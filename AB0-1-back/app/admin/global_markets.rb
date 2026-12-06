# frozen_string_literal: true

ActiveAdmin.register_page 'Global Markets' do
  menu priority: 16, label: 'Global Markets'

  content title: 'Global Market Control Center' do
    snapshot = Markets::DomainReadiness.call
    panel 'Market configuration — read only' do
      table_for snapshot[:markets] do
        column('Market') { |row| row[:code] }
        column('Origin') { |row| row[:origin] || 'Not configured' }
        column('Locale') { |row| row[:locale] }
        column('Currency') { |row| row[:currency] }
        column('Directory') { |row| row[:legacy] ? 'Legacy BR' : (row[:directory_enabled] ? 'Enabled' : 'Disabled') }
      end
      para 'DNS, TLS and frontend reachability require independent staging verification. Domain changes are deployment controlled.'
    end
    panel 'US frontend readiness (not independently verified)' do
      table_for snapshot[:markets].last[:frontend_capabilities].to_a do
        column('Capability') { |row| row.first }
        column('Configuration status') { |row| row.last }
      end
    end
    panel 'US company curation' do
      counts = snapshot[:markets].last[:presence_counts]
      para "Draft: #{counts.fetch('draft', 0)} | Published: #{counts.fetch('published', 0)} | Suspended: #{counts.fetch('suspended', 0)}"
      if Markets::UsDirectory.enabled?
        link_to 'Manage US companies', admin_market_company_presences_path
      end
      para 'Paid advertising, billing and SEO remain disabled.'
    end
  end
end
