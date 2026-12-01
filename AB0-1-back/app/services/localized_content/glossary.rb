# frozen_string_literal: true

module LocalizedContent
  module Glossary
    # Vocabulário inicial revisável; não altera números ou identificadores.
    TERMS = {
      'módulo fotovoltaico' => ['PV module', 'módulo fotovoltaico', 'módulo fotovoltaico', '光伏组件'],
      'inversor solar' => ['solar inverter', 'inversor solar', 'inversor solar', '光伏逆变器'],
      'microinversor' => ['microinverter', 'microinversor', 'microinversor', '微型逆变器'],
      'armazenamento de energia' => ['energy storage', 'almacenamiento de energía', 'armazenamento de energia', '储能'],
      'bateria' => ['battery', 'batería', 'bateria', '电池'],
      'potência nominal' => ['rated power', 'potencia nominal', 'potência nominal', '额定功率'],
      'tensão de circuito aberto' => ['open-circuit voltage', 'tensión de circuito abierto', 'tensão em circuito aberto', '开路电压'],
      'corrente de curto-circuito' => ['short-circuit current', 'corriente de cortocircuito', 'corrente de curto-circuito', '短路电流'],
      'carregador de veículo elétrico' => ['EV charger', 'cargador de vehículo eléctrico', 'carregador de veículo elétrico', '电动汽车充电桩'],
      'garantia' => ['warranty', 'garantía', 'garantia', '质保']
    }.transform_values(&:freeze).freeze

    module_function

    def for_locale(locale)
      index = Registry::LOCALES.index(locale)
      raise ArgumentError, 'Idioma não permitido' unless index

      TERMS.transform_values { |translations| translations.fetch(index) }
    end
  end
end
