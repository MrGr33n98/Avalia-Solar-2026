# frozen_string_literal: true

require 'yaml'

module MissionControl
  # Declarative, versioned DAG workflow engine.
  # Never executes arbitrary code from YAML/JSON; only allowlisted non-mutating
  # audit and proposal-creation steps. Sensitive mutations still require HITL approval + MFA.
  class WorkflowEngine
    class InvalidWorkflow < StandardError; end
    class Denied < StandardError; end
    class Conflict < StandardError; end

    ALLOWED_OPERATIONS = %w[
      companies.audit
      products.audit
      categories.audit
      reviews.audit
      seo.audit
      media.duplicates
      analytics.buyer_intent_audit
      mission.create_proposals
      mission.request_human_review
    ].freeze

    def self.create_from_yaml!(raw_yaml:, actor:)
      raise Denied unless actor&.admin?
      raise InvalidWorkflow unless raw_yaml.is_a?(String) && raw_yaml.bytesize.between?(1, 32_768)

      parsed = YAML.safe_load(raw_yaml, permitted_classes: [], permitted_symbols: [], aliases: false)
      raise InvalidWorkflow unless parsed.is_a?(Hash)

      create_from_hash!(spec: parsed, actor: actor)
    rescue Psych::Exception
      raise InvalidWorkflow
    end

    def self.create_from_hash!(spec:, actor:)
      raise Denied unless actor&.admin?
      raise InvalidWorkflow unless spec.is_a?(Hash)

      steps = Array(spec['steps'])
      raise InvalidWorkflow if steps.empty?

      steps.each do |step|
        raise InvalidWorkflow unless step.is_a?(Hash) && ALLOWED_OPERATIONS.include?(step['operation'].to_s)
      end

      trigger = spec['trigger'].is_a?(Hash) ? spec['trigger'] : {}
      workflow = MissionControlWorkflow.create!(
        name: spec['name'].to_s,
        version: (spec['version'] || 1).to_i,
        enabled: spec['enabled'] == true,
        trigger_type: trigger['type'].presence || 'manual',
        trigger_config: trigger,
        steps_schema: steps,
        created_by: actor
      )
      AuditLogger.log!(action: 'workflow.create', actor: actor, resource: workflow, risk_tier: 'R2',
                       details: { name: workflow.name, version: workflow.version })
      workflow
    rescue ActiveRecord::RecordInvalid => e
      raise InvalidWorkflow, e.message
    end

    def self.preview(workflow:)
      order = topological_sort(workflow.steps_schema)
      {
        workflow_id: workflow.id,
        name: workflow.name,
        version: workflow.version,
        enabled: workflow.enabled,
        execution_order: order,
        auto_executes_mutations: false
      }
    end

    def self.run!(workflow:, actor:, trigger_source: 'manual')
      raise Denied unless actor&.admin?
      raise Conflict unless workflow.enabled? || trigger_source == 'manual_dry_override'

      order = topological_sort(workflow.steps_schema)
      run = MissionControlWorkflowRun.create!(
        mission_control_workflow: workflow,
        triggered_by: actor,
        status: 'running',
        trigger_source: trigger_source,
        started_at: Time.current,
        step_states: {}
      )

      states = {}
      context = {}
      order.each do |step_id|
        step = workflow.steps_schema.find { |s| s['id'] == step_id }
        result = execute_allowlisted_step(step['operation'], actor: actor, workflow: workflow, context: context)
        context[step_id] = result
        states[step_id] = { 'status' => 'completed', 'operation' => step['operation'], 'output' => result }
      end

      run.update!(status: 'completed', step_states: states, finished_at: Time.current)
      AuditLogger.log!(action: 'workflow.run', actor: actor, resource: run, risk_tier: 'R2',
                       details: { workflow: workflow.name, steps: order })
      run
    rescue StandardError => e
      run&.update!(status: 'failed', error_message: e.message.to_s.slice(0, 500), finished_at: Time.current)
      raise
    end

    def self.topological_sort(steps)
      deps_map = steps.to_h { |s| [s['id'], Array(s['depends_on']).map(&:to_s)] }
      visited = {}
      visiting = {}
      order = []

      visit = lambda do |node|
        return if visited[node]
        raise InvalidWorkflow, 'Cycle detected' if visiting[node]

        visiting[node] = true
        deps_map.fetch(node, []).each { |dep| visit.call(dep) }
        visiting.delete(node)
        visited[node] = true
        order << node
      end

      deps_map.each_key { |k| visit.call(k) }
      order
    end

    def self.execute_allowlisted_step(operation, actor:, workflow:, context:)
      case operation
      when 'companies.audit'
        missing_seo = Company.where(seo_title: [nil, '']).limit(10).pluck(:id)
        { missing_seo_company_ids: missing_seo, count: missing_seo.length }
      when 'products.audit'
        missing_seo = Product.where(seo_title: [nil, '']).limit(10).pluck(:id)
        { missing_seo_product_ids: missing_seo, count: missing_seo.length }
      when 'categories.audit'
        { total_categories: Category.count, missing_seo: Category.where(seo_title: [nil, '']).count }
      when 'reviews.audit'
        { pending_reviews: Review.where(status: 'pending').count }
      when 'seo.audit'
        { companies_missing_seo: Company.where(seo_title: [nil, '']).count, products_missing_seo: Product.where(seo_title: [nil, '']).count }
      when 'media.duplicates'
        { duplicate_groups: MediaEngine.duplicates.length }
      when 'analytics.buyer_intent_audit'
        ResourceReader.buyer_intent_diagnostics
      when 'mission.create_proposals'
        task = MissionControlTask.create!(
          created_by: actor,
          request_id: SecureRandom.uuid,
          title: "Workflow #{workflow.name} v#{workflow.version} findings",
          department: 'other',
          priority: 'p2',
          metadata: { workflow_id: workflow.id, summary: context.keys }
        )
        { created_task_id: task.id }
      when 'mission.request_human_review'
        { review_requested: true, auto_approved: false }
      else
        raise InvalidWorkflow, "Unsupported step operation: #{operation}"
      end
    end
  end
end

