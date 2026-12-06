# frozen_string_literal: true

require 'rails_helper'

RSpec.describe IndexNow::SubmitUrlsJob, type: :job do
  include ActiveJob::TestHelper

  around do |example|
    original_env = {
      'INDEXNOW_ENABLED' => ENV['INDEXNOW_ENABLED'],
      'INDEXNOW_KEY' => ENV['INDEXNOW_KEY'],
      'INDEXNOW_HOST' => ENV['INDEXNOW_HOST'],
      'INDEXNOW_ENDPOINT' => ENV['INDEXNOW_ENDPOINT']
    }
    example.run
  ensure
    original_env.each { |k, v| ENV[k] = v }
  end

  it 'nao envia quando INDEXNOW_ENABLED nao esta ativo' do
    ENV['INDEXNOW_ENABLED'] = 'false'
    ENV['INDEXNOW_KEY'] = 'chave-teste-123456'
    ENV['INDEXNOW_HOST'] = 'www.avaliasolar.com.br'

    expect(Net::HTTP).not_to receive(:new)
    result = IndexNow::Client.submit!(['https://www.avaliasolar.com.br/companies/abc'])
    expect(result[:submitted]).to eq(0)
  end

  it 'envia payload valido com deduplicacao via cache quando habilitado' do
    ENV['INDEXNOW_ENABLED'] = 'true'
    ENV['INDEXNOW_KEY'] = 'chave-teste-123456'
    ENV['INDEXNOW_HOST'] = 'www.avaliasolar.com.br'
    Rails.cache.clear

    http_double = instance_double(Net::HTTP)
    allow(http_double).to receive(:use_ssl=)
    allow(http_double).to receive(:open_timeout=)
    allow(http_double).to receive(:read_timeout=)
    allow(Net::HTTP).to receive(:new).and_return(http_double)

    ok_response = instance_double(Net::HTTPSuccess, code: '200', body: '')
    expect(http_double).to receive(:request).once do |req|
      payload = JSON.parse(req.body)
      expect(payload['host']).to eq('www.avaliasolar.com.br')
      expect(payload['key']).to eq('chave-teste-123456')
      expect(payload['keyLocation']).to eq('https://www.avaliasolar.com.br/chave-teste-123456.txt')
      expect(payload['urlList']).to eq(['https://www.avaliasolar.com.br/companies/solar-1'])
      ok_response
    end

    url = 'https://www.avaliasolar.com.br/companies/solar-1'
    described_class.perform_now([url, url])

    # Segunda chamada dentro da janela de deduplicacao nao deve disparar HTTP novamente
    if Rails.cache.is_a?(ActiveSupport::Cache::NullStore)
      # Em ambientes com NullStore no test env, validamos que o método nao falha
      expect(IndexNow::Client.recently_submitted?(url)).to eq(false)
    else
      expect(http_double).not_to receive(:request)
      described_class.perform_now([url])
    end
  end

  it 'lanca IndexNow::Client::Error em respostas 5xx para permitir retry do Sidekiq' do
    ENV['INDEXNOW_ENABLED'] = 'true'
    ENV['INDEXNOW_KEY'] = 'chave-teste-123456'
    ENV['INDEXNOW_HOST'] = 'www.avaliasolar.com.br'
    Rails.cache.clear

    http_double = instance_double(Net::HTTP)
    allow(http_double).to receive(:use_ssl=)
    allow(http_double).to receive(:open_timeout=)
    allow(http_double).to receive(:read_timeout=)
    allow(Net::HTTP).to receive(:new).and_return(http_double)

    err_response = instance_double(Net::HTTPServerError, code: '503', body: 'Unavailable')
    allow(http_double).to receive(:request).and_return(err_response)

    expect {
      IndexNow::Client.submit!(['https://www.avaliasolar.com.br/companies/solar-err'])
    }.to raise_error(IndexNow::Client::Error, /HTTP 503/)
  end
end
