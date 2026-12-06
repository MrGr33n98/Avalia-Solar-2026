# frozen_string_literal: true

module IndexNowNotifiable
  extend ActiveSupport::Concern

  included do
    after_commit :enqueue_index_now_notification, on: %i[create update destroy]
  end

  private

  def enqueue_index_now_notification
    return unless IndexNow::Client.configured?
    return unless should_notify_index_now?

    urls = index_now_urls.compact.uniq
    return if urls.empty?

    IndexNow::SubmitUrlsJob.perform_later(urls)
  rescue StandardError => e
    Rails.logger.warn("[IndexNow] Falha ao enfileirar notificação para #{self.class.name}##{id}: #{e.message}")
  end

  def should_notify_index_now?
    true
  end

  def index_now_urls
    []
  end
end
