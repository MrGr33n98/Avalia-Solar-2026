# frozen_string_literal: true

required_schema = {
  creator_leads: %i[
    creator_user_id
    publication_id
    visitor_id
    name
    email
    intent
    consent_at
    status
    admin_notes
    handled_at
  ],
  creator_tree_blocks: %i[
    reviewer_id
    company_id
    publication_id
    block_type
    title
    position
    active
    metadata
    clicks_count
  ],
  sales_campaigns: %i[
    company_id
    name
    campaign_key
    status
    campaign_type
    audience_filter
    scheduled_at
    total_recipients
    processed_recipients
    sent_count
    delivered_count
    opened_count
    clicked_count
    bounced_count
    unsubscribed_count
    revenue_attributed_cents
    email_template_id
    user_id
  ],
  sales_campaign_recipients: %i[
    company_id
    sales_campaign_id
    email
    status
  ],
  sales_campaign_daily_metrics: %i[
    company_id
    sales_campaign_id
    metric_date
  ],
  sales_email_accounts: %i[
    company_id
    user_id
    email
    provider
    provider_account_id
    provider_region
    connection_status
    sync_status
    last_synced_at
    messages_imported
    messages_failed
    sync_error
  ],
  sales_email_sync_states: %i[
    company_id
    sales_email_account_id
    provider_folder_id
    cursor
    high_watermark_at
    last_started_at
    last_succeeded_at
    last_error_code
    retry_count
    lease_until
  ],
  sales_email_threads: %i[
    company_id
    sales_email_account_id
    assigned_user_id
    provider_thread_id
    subject_normalized
    status
    first_message_at
    last_message_at
    message_count
  ],
  sales_email_messages: %i[
    company_id
    sales_email_account_id
    sales_email_thread_id
    direction
    provider_message_id
    provider_folder_id
    provider_received_at
    from_email
    to_email
    subject
    status
    is_read
    read_at
  ],
  sales_email_signatures: %i[
    company_id
    user_id
    name
    body_html
    is_default
    settings
  ],
  sales_ai_settings: %i[
    company_id
    provider
    enabled
    openrouter_api_key_ciphertext
    openrouter_masked_key
    openrouter_key_status
    monthly_budget_usd
    daily_user_limit
    fallback_enabled
    require_zdr
    allowed_models
    allowed_context_fields
  ],
  sales_ai_model_profiles: %i[
    company_id
    feature
    primary_model_id
    fallback_model_id
    temperature
    max_tokens
    enabled
    quota_daily
  ],
  sales_ai_generations: %i[
    company_id
    user_id
    feature
    action_name
    provider
    requested_model
    resolved_model
    prompt_version
    status
    output_json
    warnings
    sources_used
    missing_fields
    prompt_tokens
    completion_tokens
    estimated_cost_usd
    latency_ms
  ]
}.freeze

required_indexes = {
  creator_leads: [
    { columns: %i[creator_user_id created_at] },
    { columns: [:status] },
    { columns: %i[creator_user_id status created_at], name: 'idx_creator_leads_inbox' }
  ],
  creator_tree_blocks: [
    { columns: %i[reviewer_id position] },
    { columns: %i[reviewer_id active] },
    { columns: [:block_type] }
  ]
}.freeze

required_migrations = %w[
  20260814122000
  20260814124000
  20260814125000
  20260817200000
  20260905000001
  20260905000002
  20260905000003
  20260905000004
  20261028010000
  20261028210000
  20261029160000
  20261029163000
  20261029200000
].freeze

required_foreign_keys = {
  creator_leads: {
    creator_user_id: :users,
    publication_id: :reviewer_publications,
    visitor_id: :users
  },
  creator_tree_blocks: {
    reviewer_id: :reviewer_profiles,
    company_id: :companies,
    publication_id: :reviewer_publications
  }
}.freeze

required_groups_schema = {
  groups: %i[name slug description short_description visibility membership_mode posting_mode status owner_id
             category_id official verified featured members_count posts_count],
  group_memberships: %i[group_id user_id role status joined_at approved_at approved_by_id notifications_level muted_until]
}.freeze

required_groups_indexes = {
  groups: [
    { columns: [:slug], unique: true },
    { columns: [:status] },
    { columns: [:visibility] },
    { columns: [:featured] },
    { columns: %i[status visibility] }
  ],
  group_memberships: [
    { columns: %i[group_id user_id] },
    { columns: %i[group_id status] },
    { columns: %i[group_id role] }
  ]
}.freeze

required_groups_migrations = %w[20260824200000 20260824200100].freeze

required_groups_foreign_keys = {
  groups: { owner_id: :users, category_id: :categories },
  group_memberships: { group_id: :groups, user_id: :users, approved_by_id: :users }
}.freeze

required_groups_checks = {
  groups: %w[groups_visibility_check groups_membership_mode_check groups_posting_mode_check groups_status_check],
  group_memberships: %w[group_memberships_role_check group_memberships_status_check group_memberships_notifications_level_check]
}.freeze

required_phase_two_schema = {
  group_topics: %i[group_id name slug description position active posts_count],
  group_rules: %i[group_id title description position active]
}.freeze

required_phase_two_migrations = %w[20260825120000 20260825120100].freeze

required_i18n_schema = {
  localized_content_entries: %i[entity_type entity_id field locale source_digest translated_text status provider reviewed_by reviewed_at],
  localized_content_attempts: %i[attempted_on entity_type entity_id field locale source_digest reserved_usd_micros reported_tokens reported_model outcome],
  localized_content_events: %i[localized_content_entry_id action actor reason before_status after_status before_text_digest after_text_digest created_at],
  user_locale_preferences: %i[user_id email_locale]
}.freeze
required_i18n_migrations = %w[20261201090000 20261201090100 20261201090200 20261201090300 20261201090400 20261201090500].freeze
connection = ActiveRecord::Base.connection
errors = []

required_i18n_schema.each do |table, columns|
  unless connection.data_source_exists?(table)
    errors << "tabela i18n ausente: #{table}"
    next
  end
  columns.each do |column|
    errors << "coluna i18n ausente: #{table}.#{column}" unless connection.column_exists?(table, column)
  end
end
errors << 'extensão pgcrypto ausente para busca localizada' unless connection.extension_enabled?('pgcrypto')
if connection.data_source_exists?(:localized_content_entries)
  unless connection.index_exists?(:localized_content_entries, %i[entity_type entity_id field locale source_digest], unique: true, name: 'idx_localized_content_source')
    errors << 'índice único de origem i18n ausente'
  end
end
if connection.data_source_exists?(:user_locale_preferences)
  errors << 'índice único de preferência ausente' unless connection.index_exists?(:user_locale_preferences, :user_id, unique: true)
end

required_schema.each do |table, columns|
  unless connection.data_source_exists?(table)
    errors << "tabela ausente: #{table}"
    next
  end

  columns.each do |column|
    errors << "coluna ausente: #{table}.#{column}" unless connection.column_exists?(table, column)
  end
end

required_indexes.each do |table, indexes|
  next unless connection.data_source_exists?(table)

  indexes.each do |index_definition|
    index_exists = if index_definition[:name]
                     connection.index_exists?(table, index_definition[:columns], name: index_definition[:name])
                   else
                     connection.index_exists?(table, index_definition[:columns])
                   end
    next if index_exists

    description = index_definition[:name] || index_definition[:columns].join('_')
    errors << "índice ausente: #{table}.#{description}"
  end
end

required_foreign_keys.each do |table, foreign_keys|
  next unless connection.data_source_exists?(table)

  actual_foreign_keys = connection.foreign_keys(table)
  foreign_keys.each do |column, target_table|
    exists = actual_foreign_keys.any? do |foreign_key|
      foreign_key.options[:column].to_s == column.to_s && foreign_key.to_table.to_s == target_table.to_s
    end
    errors << "chave estrangeira ausente: #{table}.#{column} -> #{target_table}" unless exists
  end
end

required_groups_schema.each do |table, columns|
  unless connection.data_source_exists?(table)
    errors << "tabela ausente: #{table}"
    next
  end

  columns.each do |column|
    errors << "coluna ausente: #{table}.#{column}" unless connection.column_exists?(table, column)
  end
end

required_groups_indexes.each do |table, indexes|
  next unless connection.data_source_exists?(table)

  indexes.each do |index_definition|
    index_exists = connection.index_exists?(
      table,
      index_definition[:columns],
      unique: index_definition.fetch(:unique, false)
    )
    errors << "índice ausente: #{table}.#{index_definition[:columns].join('_')}" unless index_exists
  end
end

required_groups_foreign_keys.each do |table, foreign_keys|
  next unless connection.data_source_exists?(table)

  actual_foreign_keys = connection.foreign_keys(table)
  foreign_keys.each do |column, target_table|
    exists = actual_foreign_keys.any? do |foreign_key|
      foreign_key.options[:column].to_s == column.to_s && foreign_key.to_table.to_s == target_table.to_s
    end
    errors << "chave estrangeira ausente: #{table}.#{column} -> #{target_table}" unless exists
  end
end

required_groups_checks.each do |table, constraint_names|
  next unless connection.data_source_exists?(table)

  check_constraints = connection.check_constraints(table).map(&:name)
  constraint_names.each do |constraint_name|
    errors << "constraint ausente: #{table}.#{constraint_name}" unless check_constraints.include?(constraint_name)
  end
end

required_phase_two_schema.each do |table, columns|
  unless connection.data_source_exists?(table)
    errors << "tabela ausente: #{table}"
    next
  end

  columns.each do |column|
    errors << "coluna ausente: #{table}.#{column}" unless connection.column_exists?(table, column)
  end
end

applied_migrations = connection.select_values('SELECT version FROM schema_migrations')
required_i18n_migrations.each do |version|
  errors << "migration i18n não aplicada: #{version}" unless applied_migrations.include?(version)
end
required_migrations.each do |version|
  errors << "migration não aplicada: #{version}" unless applied_migrations.include?(version)
end

required_groups_migrations.each do |version|
  errors << "migration não aplicada: #{version}" unless applied_migrations.include?(version)
end

required_phase_two_migrations.each do |version|
  errors << "migration não aplicada: #{version}" unless applied_migrations.include?(version)
end

# Validação de contrato de código do SyncEmailAccountJob contra EmailSyncState (GAP-01 / GAP-08)
sync_job_path = Rails.root.join('app/jobs/sales/sync_email_account_job.rb')
if File.exist?(sync_job_path)
  sync_job_source = File.read(sync_job_path)
  if sync_job_source.include?('sync_state.imported_count')
    errors << 'regressão detectada: Sales::SyncEmailAccountJob referencia sync_state.imported_count inexistente'
  end
end

if errors.empty?
  schema_version = applied_migrations.max || 'unknown'
  puts "Schema contract OK (schema_version=#{schema_version})"
else
  warn 'Schema contract FAILED:'
  errors.each { |error| warn "- #{error}" }
  exit 1
end
