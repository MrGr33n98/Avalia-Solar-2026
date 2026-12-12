ActiveAdmin.register_page 'Autorizações de ingestão' do
  menu label: 'Ingestão: autorizações', priority: 5

  content title: 'Autorizações de ingestão do catálogo' do
    para 'A emissão e o aceite exigem MFA na interface administrativa.'
    para 'A CLI e o cron recebem apenas ondas já autenticadas.'
    link_to 'Abrir fluxo de autorização', admin_catalog_ingestion_authorizations_path, class: 'button primary'
  end
end
