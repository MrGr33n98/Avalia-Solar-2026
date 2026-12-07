# frozen_string_literal: true

class Current < ActiveSupport::CurrentAttributes
  attribute :posthog_session_id, :posthog_distinct_id
end
