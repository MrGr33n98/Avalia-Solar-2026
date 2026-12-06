require 'rails_helper'

RSpec.describe Company, type: :model do
  let(:category) { Category.create!(name: 'Solar', description: 'Categoria de energia solar') }

  describe 'validacoes' do
    it 'permite empresa sem CNPJ' do
      company = build(:company, cnpj: nil, status: 'pending')

      expect(company).to be_valid
    end

    it 'valida formato de CNPJ quando informado' do
      company = build(:company, status: 'pending', cnpj: 'cnpj-invalido')

      expect(company).not_to be_valid
      expect(company.errors[:cnpj]).to be_present
    end

    it 'impede CNPJ duplicado antes de persistir' do
      create(:company, cnpj: '11222333000181')
      duplicate = build(:company, cnpj: '11.222.333/0001-81')

      expect(duplicate).not_to be_valid
      expect(duplicate.errors[:cnpj]).to include('já está cadastrado')
    end

    it 'exige whatsapp_url quando whatsapp_enabled' do
      company = build(:company, whatsapp_enabled: true, whatsapp_url: nil)

      expect(company).not_to be_valid
      expect(company.errors[:whatsapp_url]).to be_present
    end

    it 'nao permite status active sem requisitos' do
      company = build(:company, status: 'active', email: nil, state: nil, city: nil)

      expect(company).not_to be_valid
      expect(company.errors[:email]).to be_present
    end

    it 'valida estado invalido' do
      company = build(:company, state: 'ZZ', city: 'Cidade Inexistente')

      expect(company).not_to be_valid
      expect(company.errors[:state]).to be_present
    end

    it 'valida cidade fora do estado' do
      company = build(:company, state: 'SP', city: 'Cidade Inexistente')

      expect(company).not_to be_valid
      expect(company.errors[:city]).to be_present
    end

    it 'valida faixa de ticket' do
      company = build(:company, minimum_ticket: 200, maximum_ticket: 100)

      expect(company).not_to be_valid
      expect(company.errors[:minimum_ticket]).to be_present
    end

    it 'normaliza caracteres de controle em project_types antes da validação' do
      company = build(:company, project_types: ["Carregadores \npara Veículos Elétricos"])

      expect(company).to be_valid
      expect(company.project_types).to eq(['Carregadores para Veículos Elétricos'])
    end

    context 'corporate email validation' do
      it 'allows public email when status is pending' do
        company = build(:company, status: 'pending', email_public: 'test@gmail.com')
        expect(company.valid?).to be true
      end

      it 'allows email with different domain when status is active' do
        company = build(
          :company,
          status: 'active',
          website: 'https://corporativo.com',
          email: 'test@gmail.com'
        )
        company.valid?
        expect(company.errors[:email]).to be_empty
      end

      it 'allows email matching website domain when status is active' do
        company = build(
          :company,
          status: 'active',
          website: 'https://corporativo.com',
          email: 'test@corporativo.com'
        )
        company.valid?
        expect(company.errors[:email]).to be_empty
      end
    end
  end

  describe '#reviews_average e rating_avg com 0 avaliações' do
    let(:company) { create(:company, status: 'pending') }

    it 'retorna nil para reviews_average e rating_avg quando nao possui avaliacoes publicadas' do
      expect(company.reviews_count).to eq(0)
      expect(company.reviews_average).to be_nil
      expect(company.rating_avg).to be_nil
      expect(company.average_rating).to be_nil
    end
  end

  describe '#ready_for_activation?' do
    it 'retorna true com requisitos completos' do
      company = build(
        :company,
        status: 'active',
        name: 'Empresa Solar',
        description: 'Descricao da empresa',
        email: 'contato@empresa.com',
        state: 'SP',
        city: 'São Paulo',
        phone: '11999999999'
      )
      company.categories << category

      expect(company.ready_for_activation?).to be(true)
      expect(company).to be_valid
    end
  end

  describe 'country_code validations and serializers' do
    it 'permite cadastro pendente brasileiro sem UF e cidade, mas nao permite ativacao' do
      company = build(:company, status: 'pending', country_code: 'BR', state: nil, city: nil, cnpj: nil)

      expect(company).to be_valid
      expect(company.ready_for_activation?).to be(false)
      company.status = 'active'
      company.categories << category
      expect(company).not_to be_valid
      expect(company.errors[:state]).to be_present
      expect(company.errors[:city]).to be_present
    end

    it 'rejeita UF invalida quando informada mesmo em cadastro pendente' do
      company = build(:company, status: 'pending', country_code: 'BR', state: 'ZZ', city: nil)

      expect(company).not_to be_valid
      expect(company.errors[:state]).to be_present
    end

    it 'rejeita cidade brasileira informada sem UF mesmo em cadastro pendente' do
      company = build(:company, status: 'pending', country_code: 'BR', state: nil, city: 'São Paulo')

      expect(company).not_to be_valid
      expect(company.errors[:city]).to be_present
    end

    it 'permite ativacao internacional com cidade e sem UF' do
      company = build(:company, status: 'active', country_code: 'NL', state: nil, city: 'Amsterdã')

      expect(company.ready_for_activation?).to be(true)
      expect(company).to be_valid
    end

    it 'impede ativacao internacional sem cidade' do
      company = build(:company, status: 'active', country_code: 'NL', state: nil, city: nil)

      expect(company.ready_for_activation?).to be(false)
      expect(company).not_to be_valid
      expect(company.errors[:city]).to be_present
    end

    it 'permite state em branco para empresa internacional e rejeita UF brasileira' do
      intl = build(:company, country_code: 'NL', state: nil, city: 'Amsterdã')
      expect(intl).to be_valid

      invalid_intl = build(:company, country_code: 'NL', state: 'SP', city: 'Amsterdã')
      expect(invalid_intl.ready_for_activation?).to be(false)
      expect(invalid_intl).not_to be_valid
      expect(invalid_intl.errors[:state]).to be_present
    end

    it 'expoe country_code nos serializers publicos' do
      company = build(:company, id: 99, country_code: 'DE', state: nil, city: 'Munique')

      expect(CompanySerializer.new(company).as_json[:country_code]).to eq('DE')
      expect(CompanyCardSerializer.new(company).as_json[:country_code]).to eq('DE')
      expect(CompanyListSerializer.new(company).as_json[:country_code]).to eq('DE')
    end
  end
end
