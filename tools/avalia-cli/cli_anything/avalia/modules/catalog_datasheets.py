"""Inventário de PDFs locais sem inferir correspondência técnica ou direitos."""

import hashlib
import re
from pathlib import Path


def inspect_datasheet(directory: Path, source_id: str):
    if not re.fullmatch(r'[0-9]+', source_id):
        raise ValueError('ID de origem inválido para arquivo de datasheet')
    path = directory / f'{source_id}.pdf'
    if not path.is_file() or path.is_symlink():
        return {'source_id': source_id, 'status': 'missing', 'rights': 'unknown', 'approved': False}
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        header = stream.read(8)
        digest.update(header)
        tail = header
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
            tail = (tail + block)[-2048:]
    markers_valid = header.startswith(b'%PDF-') and b'%%EOF' in tail
    return {'source_id': source_id, 'filename': path.name, 'size_bytes': path.stat().st_size,
            'sha256': digest.hexdigest(), 'integrity': 'markers_only' if markers_valid else 'invalid',
            'status': 'rights_pending' if markers_valid else 'rejected',
            'technical_match': 'unverified', 'rights': 'unknown', 'approved': False}
