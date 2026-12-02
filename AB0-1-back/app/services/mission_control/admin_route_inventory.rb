# frozen_string_literal: true

module MissionControl
  # Runtime route discovery, not proof of ActiveAdmin functional equivalence.
  class AdminRouteInventory
    def self.call
      routes = Rails.application.routes.routes.filter_map do |route|
        defaults = route.defaults
        controller = defaults[:controller].to_s
        action = defaults[:action].to_s
        next unless controller.start_with?('admin/') && action.present?

        { controller: controller, action: action, verb: route.verb.to_s,
          path: route.path.spec.to_s, parity: 'unverified' }
      end.uniq.sort_by { |row| [row[:controller], row[:action], row[:verb], row[:path]] }
      {
        schema_version: 1, inventory_type: 'runtime_admin_route_candidates',
        candidate_count: routes.length, controller_count: routes.map { |row| row[:controller] }.uniq.length,
        routes: routes, verified_action_count: 0, coverage_percent: nil,
        limitations: %w[routes_are_not_functional_actions batch_action_variants_not_expanded
                        form_fields_and_policies_not_audited cli_equivalence_not_verified],
        execution_enabled: false
      }
    end
  end
end
