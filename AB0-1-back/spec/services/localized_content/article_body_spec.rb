# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::ArticleBody do
  let(:source) { '<h2>Energia solar</h2><p>Potência 10 kW. <a href="https://example.com">Saiba mais</a></p>' }
  let(:translation) { '<h2>Solar energy</h2><p>Power 10 kW. <a href="https://example.com">Learn more</a></p>' }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_ARTICLE_HTML_ENABLED').and_return('true')
  end

  it 'accepts reviewed HTML preserving tags, links and numbers' do
    expect(described_class.validate!(source, translation)).to include('Solar energy', 'https://example.com', '10 kW')
  end

  it 'rejects structural changes, unsafe HTML, modified links and numbers' do
    [
      translation.sub('<h2>', '<h3>').sub('</h2>', '</h3>'),
      translation.sub('10 kW', '20 kW'),
      translation.sub('example.com', 'other.example'),
      translation.sub('<p>', '<p onclick="alert(1)">'),
      translation + '<script>alert(1)</script>'
    ].each do |text|
      expect { described_class.validate!(source, text) }.to raise_error(ArgumentError)
    end
  end

  it 'fails closed when disabled and when source changes' do
    expect { LocalizedContent::Workflow.validate_pair!(source, translation, 'invalid',
                                                        type: 'Article', field: 'content') }.to raise_error(ArgumentError)
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_ARTICLE_HTML_ENABLED').and_return(nil)
    expect { described_class.validate!(source, translation) }.to raise_error(ArgumentError, 'HTML de artigo desativado')
  end
end
