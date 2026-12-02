# Media Engine (`MissionControl::MediaEngine`)

- Integração nativa com `ActiveStorage::Blob` e tabela `mission_control_media_uploads`.
- Validações obrigatórias antes de persistir:
  1. Sanitização de nome de arquivo contra path traversal.
  2. Verificação real por magic bytes (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`).
  3. Consistência entre extensão e MIME detectado.
  4. Limites de tamanho (5MB imagens, 20MB PDFs).
  5. Limites de dimensões (`MAX_IMAGE_DIMENSION = 8192`, `MAX_IMAGE_PIXELS = 40_000_000`) contra decompression bombs.
- Arquivos inválidos são persistidos com status `quarantined` e motivo auditado (HTTP `422`).
- Deduplicação por `checksum_sha256`, listagem e limpeza segura de blobs órfãos (`dry_run: true` por padrão), associação vinculada a `checksum_sha256` via adapter `media.attach` com checagem de entitlement.

