import { useEffect, useMemo, useState } from 'react';

type Country = { name: string; code: string };

const COUNTRIES: Country[] = [
  { name: 'Brasil', code: '+55' }, { name: 'Argentina', code: '+54' }, { name: 'Bolívia', code: '+591' },
  { name: 'Chile', code: '+56' }, { name: 'Colômbia', code: '+57' }, { name: 'México', code: '+52' },
  { name: 'Paraguai', code: '+595' }, { name: 'Peru', code: '+51' }, { name: 'Uruguai', code: '+598' },
  { name: 'Estados Unidos', code: '+1' }, { name: 'Canadá', code: '+1' }, { name: 'Portugal', code: '+351' },
  { name: 'Espanha', code: '+34' }, { name: 'França', code: '+33' }, { name: 'Alemanha', code: '+49' },
  { name: 'Itália', code: '+39' }, { name: 'Reino Unido', code: '+44' }, { name: 'Angola', code: '+244' },
  { name: 'Moçambique', code: '+258' }, { name: 'Cabo Verde', code: '+238' }, { name: 'Austrália', code: '+61' },
  { name: 'China', code: '+86' }, { name: 'Índia', code: '+91' }, { name: 'Japão', code: '+81' },
];

function digits(value: string): string { return value.replace(/\D/g, ''); }

function splitPhone(value: string): { code: string; local: string } {
  const normalized = value.trim();
  const country = COUNTRIES.find((item) => normalized.startsWith(item.code));
  if (country) return { code: country.code, local: digits(normalized.slice(country.code.length)) };
  const raw = digits(normalized);
  return raw.startsWith('55') ? { code: '+55', local: raw.slice(2) } : { code: '+55', local: raw };
}

function formatLocal(value: string, code: string): string {
  const raw = digits(value).slice(0, code === '+55' ? 11 : 15);
  if (code !== '+55') return raw;
  if (raw.length <= 2) return raw;
  const ddd = raw.slice(0, 2);
  const rest = raw.slice(2);
  return rest.length <= 8
    ? `(${ddd}) ${rest.slice(0, 4)}${rest.length > 4 ? `-${rest.slice(4)}` : ''}`
    : `(${ddd}) ${rest.slice(0, 5)}${rest.length > 5 ? `-${rest.slice(5)}` : ''}`;
}

export function normalizePhoneInput(value: string): string {
  const { code, local } = splitPhone(value);
  return local ? `${code}${local}` : '';
}

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}

export function PhoneInput({ value, onChange, disabled, required, id, 'aria-label': ariaLabel, className }: PhoneInputProps) {
  const initial = useMemo(() => splitPhone(value), [value]);
  const [code, setCode] = useState(initial.code);
  const [local, setLocal] = useState(formatLocal(initial.local, initial.code));

  useEffect(() => {
    const next = splitPhone(value);
    setCode(next.code);
    setLocal(formatLocal(next.local, next.code));
  }, [value]);

  const update = (nextCode: string, nextLocal: string) => {
    setCode(nextCode);
    setLocal(formatLocal(nextLocal, nextCode));
    onChange(nextLocal ? `${nextCode}${digits(nextLocal)}` : '');
  };

  return (
    <div className={`flex gap-2 ${className ?? ''}`}>
      <select aria-label="País do telefone" value={code} disabled={disabled} onChange={(event) => update(event.target.value, local)} className="w-36 shrink-0 rounded-lg border border-[#dfe3e8] bg-white px-2 py-2 text-sm outline-none focus:border-[#005bbf] focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-900">
        {COUNTRIES.map((country) => <option key={`${country.name}-${country.code}`} value={country.code}>{country.name} ({country.code})</option>)}
      </select>
      <input id={id} aria-label={ariaLabel} type="tel" inputMode="tel" required={required} disabled={disabled} value={local} onChange={(event) => update(code, event.target.value)} placeholder={code === '+55' ? '(00) 00000-0000' : 'Número de telefone'} maxLength={code === '+55' ? 15 : 18} autoComplete="tel-national" className="min-w-0 flex-1 rounded-lg border border-[#dfe3e8] px-3 py-2 text-sm outline-none focus:border-[#005bbf] focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-900" />
    </div>
  );
}
