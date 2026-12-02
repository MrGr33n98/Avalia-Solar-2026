# frozen_string_literal: true

module MissionControl
  class ReviewProposal
    class Denied < StandardError; end
    class Conflict < StandardError; end
    class Invalid < StandardError; end

    REVIEW_WINDOW = 24.hours

    # Revisa conteúdo textual, jamais autoriza uma mutação de negócio.
    def self.call(assignment:, actor:, decision:, expected_version:, expected_digest:, reason:)
      raise Denied unless actor&.admin?
      unless MissionControlProposalReview::DECISIONS.include?(decision) &&
             expected_version.is_a?(Integer) && expected_version >= 0 &&
             expected_digest.is_a?(String) && /\A[0-9a-f]{64}\z/.match?(expected_digest) &&
             reason.is_a?(String) && reason.strip.present? && reason.length <= 500
        raise Invalid
      end

      task = assignment.mission_control_task
      task.with_lock do
        assignment.lock!
        unless task.status == 'ready' && task.lock_version == expected_version &&
               assignment.task_version == expected_version && assignment.status == 'submitted' &&
               assignment.submitted_at && assignment.submitted_at + REVIEW_WINDOW > Time.current &&
               assignment.proposal.present? &&
               assignment.proposal_digest == expected_digest &&
               Digest::SHA256.hexdigest(assignment.proposal) == expected_digest
          raise Conflict
        end
        raise Conflict if MissionControlProposalReview.exists?(mission_control_assignment: assignment)

        MissionControlProposalReview.create!(
          mission_control_assignment: assignment, reviewed_by: actor, task_version: expected_version,
          proposal_digest: expected_digest, decision: decision, reason: reason.strip
        )
      end
    end
  end
end
