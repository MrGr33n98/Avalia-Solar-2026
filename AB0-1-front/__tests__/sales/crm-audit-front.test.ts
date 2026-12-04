import fs from 'fs';
import path from 'path';
import { renderHook, act } from '@testing-library/react';
import { useVisibleInterval } from '@/hooks/useVisibleInterval';

describe('useVisibleInterval', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  const setVisibility = (state: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('para de chamar com a aba escondida e chama de novo ao voltar', () => {
    const callback = jest.fn();
    renderHook(() => useVisibleInterval(callback, 1000));

    act(() => { jest.advanceTimersByTime(3000); });
    expect(callback).toHaveBeenCalledTimes(3);

    act(() => { setVisibility('hidden'); jest.advanceTimersByTime(5000); });
    expect(callback).toHaveBeenCalledTimes(3);

    act(() => { setVisibility('visible'); });
    expect(callback).toHaveBeenCalledTimes(4);
  });

  it('não agenda nada com intervalo nulo', () => {
    const callback = jest.fn();
    renderHook(() => useVisibleInterval(callback, null));
    act(() => { jest.advanceTimersByTime(5000); });
    expect(callback).not.toHaveBeenCalled();
  });
});

describe('textos visíveis do CRM', () => {
  const roots = ['components/sales', 'app/dashboard/sales'].map((dir) => path.join(process.cwd(), dir));
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name)) files.push(full);
    }
  };
  roots.forEach(walk);

  // Remove comentários e imports; identificadores como NutshellReportCanvas não
  // casam com \bNutshell\b, então o que sobra é string ou texto de JSX.
  const visibleCode = (source: string) => source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:"'`])\/\/.*$/gm, '$1')
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?/gm, '');

  it('não mostram o nome do Nutshell em strings ou texto de JSX', () => {
    const offenders = files.filter((file) => /\bNutshell\b/.test(visibleCode(fs.readFileSync(file, 'utf8'))));
    expect(offenders.map((file) => path.relative(process.cwd(), file))).toEqual([]);
  });

  it('a regra ignora comentários, imports e identificadores', () => {
    const sample = [
      "import { NutshellFilterBar } from '@/components/sales/filters/NutshellFilterBar';",
      '// estilo Nutshell',
      '{/* Nutshell Header */}',
      'const view = <NutshellReportCanvas />;',
    ].join('\n');
    expect(/\bNutshell\b/.test(visibleCode(sample))).toBe(false);
    expect(/\bNutshell\b/.test(visibleCode('<h2>Funil Nutshell</h2>'))).toBe(true);
  });
});
