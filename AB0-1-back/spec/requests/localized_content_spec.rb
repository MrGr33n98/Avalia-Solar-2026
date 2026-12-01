# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Prévia pública de traduções', type: :request do
  before { allow(ENV).to receive(:[]).and_call_original }

  it 'retorna 404 sem a flag' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return(nil)
    get '/api/v1/localized_content/products/1', params: { locale: 'en' }
    expect(response).to have_http_status(:not_found)
    expect(response.headers['Cache-Control']).to include('no-store')
  end

  it 'recusa tipos privados, idiomas inválidos e ids fora do contrato' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return('true')
    get '/api/v1/localized_content/users/1', params: { locale: 'en' }
    expect(response).to have_http_status(:not_found)
    get '/api/v1/localized_content/products/1', params: { locale: 'fr' }
    expect(response).to have_http_status(:not_found)
    get '/api/v1/localized_content/products/abc', params: { locale: 'en' }
    expect(response).to have_http_status(:not_found)
  end
end
