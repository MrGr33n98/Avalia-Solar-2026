# frozen_string_literal: true

module IndexNow
  class SubmitUrlsJob < ApplicationJob
    queue_as :default

    retry_on IndexNow::Client::Error, wait: :exponentially_longer, attempts: 5

    def perform(urls)
      return unless IndexNow::Client.configured?

      IndexNow::Client.submit!(urls)
    end
  end
end
