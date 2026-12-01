# frozen_string_literal: true

module Mcp
  module Public
    module LocalizedCopy
      TARGETS = %w[en es pt-PT zh-CN].freeze
      COPY = {
        "Somente avaliações aprovadas são incluídas." => ["Only approved reviews are included.","Solo se incluyen reseñas aprobadas.","Apenas são incluídas avaliações aprovadas.","仅包含已批准的评价。"].freeze,
        "Amostras pequenas podem não representar toda a experiência dos clientes." => ["Small samples may not represent the full customer experience.","Las muestras pequeñas pueden no representar toda la experiencia de los clientes.","Amostras pequenas podem não representar toda a experiência dos clientes.","小样本可能无法代表所有客户体验。"].freeze,
        "Não há inferência de qualidade quando a amostra é vazia." => ["No quality inference is made when the sample is empty.","No se infiere la calidad cuando la muestra está vacía.","Não se infere a qualidade quando a amostra está vazia.","样本为空时不推断质量。"].freeze,
        "Serviços publicados pela empresa; disponibilidade e preços não foram verificados." => ["Services published by the company; availability and prices have not been verified.","Servicios publicados por la empresa; no se han verificado disponibilidad ni precios.","Serviços publicados pela empresa; disponibilidade e preços não foram verificados.","服务由企业发布；可用性与价格未经核实。"].freeze,
        "Prévia de até cinco serviços; consulte o perfil público para o catálogo completo." => ["Preview of up to five services; see the public profile for the full catalog.","Vista previa de hasta cinco servicios; consulta el perfil público para ver el catálogo completo.","Pré-visualização de até cinco serviços; consulte o perfil público para ver o catálogo completo.","最多预览五项服务；完整目录请查看公开资料。"].freeze,
        "Informações sujeitas à disponibilidade regional e viabilidade técnica da distribuidora local." => ["Information is subject to regional availability and technical feasibility with the local electricity distributor.","Información sujeta a disponibilidad regional y viabilidad técnica de la distribuidora local.","Informações sujeitas à disponibilidade regional e viabilidade técnica da distribuidora local.","信息取决于地区可用性及当地配电公司的技术可行性。"].freeze,
        "Solicitar Orçamento" => ["Request a quote","Solicitar presupuesto","Pedir orçamento","请求报价"].freeze,
        "Soluções solares com %{company}" => ["Solar solutions with %{company}","Soluciones solares con %{company}","Soluções solares com %{company}","%{company} 的太阳能解决方案"].freeze,
        "Cidade da sede não comprova cobertura de atendimento." => ["Headquarters location does not establish service coverage.","La sede no demuestra cobertura de servicio.","A localização da sede não comprova a cobertura do serviço.","总部所在地不能证明服务覆盖范围。"].freeze,
        "Informações declaradas e avaliações devem ser verificadas na página pública." => ["Check declared information and reviews on the public profile.","Comprueba la información declarada y las reseñas en el perfil público.","Confirme as informações declaradas e avaliações no perfil público.","请在公开资料中核实企业声明和评价。"].freeze,
        "Cobertura geográfica informada pela empresa, não necessariamente verificada." => ["Geographic coverage is declared by the company and may not be verified.","La cobertura geográfica es declarada por la empresa y puede no estar verificada.","Cobertura geográfica indicada pela empresa, não necessariamente verificada.","地理覆盖范围由企业声明，未必经过核实。"].freeze,
        "O campo vertical é desconhecido até que a taxonomia seja formalmente validada." => ["The vertical field is unknown until the taxonomy is formally validated.","El campo vertical es desconocido hasta validar formalmente la taxonomía.","O campo vertical é desconhecido até à validação formal da taxonomia.","正式验证分类体系之前，行业字段未知。"].freeze,
        "Comparação informativa; não identifica melhor empresa ou vencedor absoluto." => ["Informational comparison; it does not identify a best company or absolute winner.","Comparación informativa; no identifica la mejor empresa ni un ganador absoluto.","Comparação informativa; não identifica a melhor empresa nem um vencedor absoluto.","仅供参考的比较，不确定最佳企业或绝对赢家。"].freeze,
        "Patrocínio não influencia esta matriz." => ["Sponsorship does not influence this matrix.","El patrocinio no influye en esta matriz.","O patrocínio não influencia esta matriz.","赞助不影响此比较矩阵。"].freeze,
        "Ausência de evidência é desconhecida, não resposta negativa." => ["Absence of evidence means unknown, not a negative answer.","La ausencia de evidencia significa desconocido, no una respuesta negativa.","A ausência de evidência significa desconhecido, não uma resposta negativa.","缺乏证据表示未知，并不表示否定。"].freeze,
        "Alguns campos permanecem no idioma original." => ["Some fields remain in the original language.","Algunos campos permanecen en el idioma original.","Alguns campos permanecem no idioma original.","部分字段保留原始语言。"].freeze
      }.freeze
      module_function

      def text(source, locale, **values)
        index = TARGETS.index(locale)
        translated = index ? COPY.fetch(source, [])[index] || source : source
        values.empty? ? translated : format(translated, values)
      end

      def limitations(values, locale)
        values.map { |value| text(value, locale) }
      end
    end
  end
end
