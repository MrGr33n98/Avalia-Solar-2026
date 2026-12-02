# frozen_string_literal: true

module MissionControl
  class AgentAssignment
    class Denied < StandardError; end
    class Conflict < StandardError; end
    class Invalid < StandardError; end

    LEASE = 5.minutes
    TTL = 1.hour
    MAX_PROPOSAL_BYTES = 16_384

    def self.issue!(task:, actor:, executor:, agent_name:, expected_version:)
      raise Denied unless actor&.admin?
      raise Invalid unless MissionControlAssignment::EXECUTORS.include?(executor) &&
                           agent_name.is_a?(String) && agent_name.strip.present? && agent_name.length <= 80 &&
                           expected_version.is_a?(Integer)
      task.with_lock do
        raise Conflict unless task.status == 'ready' && task.lock_version == expected_version
        raise Conflict if MissionControlAssignment.exists?(mission_control_task: task)

        token = "mc_agent_#{SecureRandom.hex(32)}"
        assignment = MissionControlAssignment.create!(
          mission_control_task: task, assigned_by: actor, executor: executor, agent_name: agent_name.strip,
          task_version: task.lock_version, token_digest: MissionControlAssignment.digest(token),
          expires_at: Time.current + TTL
        )
        [assignment, token]
      end
    end

    # Lock order sempre task -> assignment; transições humanas invalidam a versão.
    def self.perform!(assignment:, action:, proposal: nil)
      raise Denied unless assignment

      task = assignment.mission_control_task
      task.with_lock do
        assignment.lock!
        now = Time.current
        raise Denied if assignment.status == 'revoked' || assignment.expires_at <= now
        raise Conflict unless task.status == 'ready' && task.lock_version == assignment.task_version

        case action
        when 'claim'
          raise Conflict unless assignment.status == 'assigned'

          assignment.update!(status: 'claimed', claimed_at: now, lease_until: [now + LEASE, assignment.expires_at].min)
        when 'heartbeat', 'submit'
          raise Conflict unless assignment.status == 'claimed' && assignment.lease_until && assignment.lease_until > now

          if action == 'heartbeat'
            assignment.update!(lease_until: [now + LEASE, assignment.expires_at].min)
          else
            raise Invalid unless proposal.is_a?(String) && proposal.strip.present? &&
                                 proposal.bytesize <= MAX_PROPOSAL_BYTES && proposal.valid_encoding?

            assignment.update!(status: 'submitted', submitted_at: now, lease_until: nil,
                               proposal: proposal, proposal_digest: Digest::SHA256.hexdigest(proposal))
          end
        else
          raise Invalid
        end
        assignment
      end
    end

    def self.revoke!(assignment:, actor:)
      raise Denied unless actor&.admin?

      assignment.mission_control_task.with_lock do
        assignment.lock!
        assignment.update!(status: 'revoked', revoked_at: Time.current) unless assignment.status == 'revoked'
        assignment
      end
    end
  end
end
