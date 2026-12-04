import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api/axios';
import { Button, Input, Select } from './ui';
import type { ClienteDetalle, ClienteRequest, ClienteUpdateRequest, Moneda, RegistroResponse, TipoTasa } from '../types';
import { getErrorMessage } from '../utils/errors';
import { fromPercent, round2, toPercent, toTimeSpan } from '../utils/format';
import { HELP } from '../utils/help';
import { FIELD_LIMITS, hasTrimmedLength } from '../utils/validation';
type FormState = {
  dni: string;
  nombres: string;
  limiteCredito: string;
  tipoTasa: TipoTasa;
  tasaCompensatoria: string;
  tasaMoratoria: string;
  diaCorte: string;
  diaPago: string;
  moneda: Moneda;
  maxMeses: string;
  horaCorte: string;
  usuario: string;
  password: string;
};
const initialState = (c?: ClienteDetalle): FormState =>
  c
    ? {
        dni: c.dni,
        nombres: c.nombres,
        limiteCredito: String(c.limiteCredito),
        tipoTasa: c.tipoTasa,
        tasaCompensatoria: String(toPercent(c.tasaCompensatoria)),
        tasaMoratoria: String(toPercent(c.tasaMoratoria)),
        diaCorte: String(c.diaCorte),
        diaPago: String(c.diaPago),
        moneda: c.moneda,
        maxMeses: String(c.maxMeses),
        horaCorte: c.horaCorte ?? '',
        usuario: c.usuario,
        password: '',
      }
    : {
        dni: '',
        nombres: '',
        limiteCredito: '',
        tipoTasa: 'Efectiva',
        tasaCompensatoria: '',
        tasaMoratoria: '0',
        diaCorte: '20',
        diaPago: '26',
        moneda: 'PEN',
        maxMeses: '1',
        horaCorte: '23:59:59',
        usuario: '',
        password: '',
      };
const isDay = (v: string) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 28;
const validate = (f: FormState, editing: boolean): string => {
  const limite = Number(f.limiteCredito);
  const compensatoria = Number(f.tasaCompensatoria);
  const moratoria = Number(f.tasaMoratoria);
  if (!/^\d{8}$/.test(f.dni)) return 'El DNI debe tener 8 dígitos.';
  if (!hasTrimmedLength(f.nombres, FIELD_LIMITS.nameMin, FIELD_LIMITS.nameMax)) return `Los nombres completos deben tener entre ${FIELD_LIMITS.nameMin} y ${FIELD_LIMITS.nameMax} caracteres.`;
  if (f.limiteCredito === '' || !Number.isFinite(limite) || limite < 0) return 'El límite de crédito no puede ser negativo.';
  if (f.tasaCompensatoria === '' || !Number.isFinite(compensatoria) || compensatoria <= 0) return 'La tasa compensatoria debe ser mayor que cero.';
  if (f.tasaMoratoria === '' || !Number.isFinite(moratoria) || moratoria < 0) return 'La tasa moratoria no puede ser negativa.';
  if (!isDay(f.diaCorte)) return 'El día de corte debe ser un número entero entre 1 y 28.';
  if (!isDay(f.diaPago)) return 'El día de pago debe ser un número entero entre 1 y 28.';
  const meses = Number(f.maxMeses);
  if (!Number.isInteger(meses) || meses < 1 || meses > 36) return 'El plazo máximo debe estar entre 1 y 36 meses.';
  if (!editing && !hasTrimmedLength(f.usuario, FIELD_LIMITS.usernameMin, FIELD_LIMITS.usernameMax)) return `El usuario debe tener entre ${FIELD_LIMITS.usernameMin} y ${FIELD_LIMITS.usernameMax} caracteres.`;
  if ((!editing || f.password) && f.password.length < FIELD_LIMITS.passwordMin) return `La contraseña debe tener al menos ${FIELD_LIMITS.passwordMin} caracteres.`;
  return '';
};
export default function ClienteForm({ cliente, onSaved, onCancel }: { cliente?: ClienteDetalle; onSaved: (detalle?: ClienteDetalle) => void; onCancel?: () => void }) {
  const editing = !!cliente;
  const [form, setForm] = useState<FormState>(() => initialState(cliente));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({
      ...form,
      [key]: key === 'dni' ? e.target.value.replace(/\D/g, '').slice(0, 8) : e.target.value,
    });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = validate(form, editing);
    setError(invalid);
    if (invalid) return;
    const base: ClienteUpdateRequest = {
      dni: form.dni,
      nombres: form.nombres.trim(),
      limiteCredito: round2(Number(form.limiteCredito)),
      tipoTasa: form.tipoTasa,
      tasaCompensatoria: fromPercent(Number(form.tasaCompensatoria)),
      tasaMoratoria: fromPercent(Number(form.tasaMoratoria)),
      diaCorte: Number(form.diaCorte),
      diaPago: Number(form.diaPago),
      moneda: form.moneda,
      maxMeses: Number(form.maxMeses),
      horaCorte: toTimeSpan(form.horaCorte),
    };
    setSaving(true);
    try {
      if (cliente) {
        const { data } = await api.put<ClienteDetalle>(`/api/clientes/${cliente.clienteId}`, { ...base, password: form.password || undefined });
        toast.success('Cliente actualizado');
        onSaved(data);
      } else {
        const { data } = await api.post<RegistroResponse>('/api/clientes', {
          ...base,
          usuario: form.usuario.trim(),
          password: form.password,
        } satisfies ClienteRequest);
        toast.success(data?.mensaje || 'Cliente registrado correctamente.');
        onSaved();
      }
    } catch (err) {
      const message = getErrorMessage(err, editing ? 'No pudimos actualizar al cliente.' : 'No pudimos crear al cliente.');
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Input label="DNI" help={HELP.dni} value={form.dni} onChange={set('dni')} inputMode="numeric" pattern="\d{8}" required />
      <Input label="Nombres completos" help={HELP.nombresCliente} value={form.nombres} onChange={set('nombres')} minLength={FIELD_LIMITS.nameMin} maxLength={FIELD_LIMITS.nameMax} required />
      <Select label="Moneda" help={HELP.moneda} value={form.moneda} onChange={set('moneda')}>
        <option value="PEN">Soles (S/)</option>
        <option value="USD">Dólares (US$)</option>
      </Select>
      <Input label="Límite de crédito" help={HELP.limiteCredito} type="number" min="0" step="0.01" value={form.limiteCredito} onChange={set('limiteCredito')} required />
      <Select label="Tipo de tasa" help={HELP.tipoTasa} value={form.tipoTasa} onChange={set('tipoTasa')}>
        <option value="Efectiva">Efectiva anual (TEA)</option>
        <option value="Nominal">Nominal anual (TNA)</option>
      </Select>
      <div className="hidden sm:block" />
      {/* CORRECCION 1: paso de 0.0001 a 0.0000001 en porcentajes.
          CODIGO ANTERIOR: min="0.0001" step="0.0001". */}
      <Input label="Tasa compensatoria anual (%)" help={HELP.tasaCompensatoria} type="number" min="0.0000001" step="0.0000001" value={form.tasaCompensatoria} onChange={set('tasaCompensatoria')} placeholder="Ej. 36" required />
      <div>
        <Input label="Tasa moratoria anual (%)" help={HELP.tasaMoratoria} type="number" min="0" step="0.0000001" value={form.tasaMoratoria} onChange={set('tasaMoratoria')} placeholder="Ej. 12" required />
        {/* CORRECCION 7: cero no sustituye la mora por la tasa compensatoria.
            CODIGO ANTERIOR: Si la tasa moratoria es 0, el sistema utiliza la tasa compensatoria para calcular la mora. */}
        {Number(form.tasaMoratoria) === 0 && <p className="mt-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs leading-5 text-indigo-800">Una tasa moratoria de 0 % significa que no se pactó interés moratorio.</p>}
        <p className="mt-2 text-xs text-slate-600">El servidor valida los topes del BCRP según la moneda, el tipo de tasa y la vigencia. Del 01/11/2026 al 30/04/2027: compensatoria máxima TEA 114.68 % PEN / 103.14 % USD; moratoria máxima TEA 17.202 % PEN / 15.471 % USD.</p>
      </div>
      <Input label="Día de corte" help={HELP.diaCorte} type="number" min="1" max="28" step="1" value={form.diaCorte} onChange={set('diaCorte')} required />
      <Input label="Día de pago" help={HELP.diaPago} type="number" min="1" max="28" step="1" value={form.diaPago} onChange={set('diaPago')} required />
      <Input label="Plazo máximo (meses)" help={HELP.maxMeses} type="number" min="1" max="36" step="1" value={form.maxMeses} onChange={set('maxMeses')} required />
      <Input label="Hora de corte" help={HELP.horaCorte} type="time" step="1" value={form.horaCorte} onChange={set('horaCorte')} />
      <Input label="Usuario cliente" help={HELP.usuarioCliente} value={form.usuario} onChange={set('usuario')} disabled={editing} autoComplete="off" minLength={FIELD_LIMITS.usernameMin} maxLength={FIELD_LIMITS.usernameMax} required={!editing} />
      <Input label={editing ? 'Nueva contraseña' : 'Contraseña'} help={editing ? HELP.passwordEdicion : HELP.password} type="password" value={form.password} onChange={set('password')} autoComplete="new-password" minLength={FIELD_LIMITS.passwordMin} required={!editing} />
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 sm:col-span-2">{error}</p>}
      <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} className="flex-1">
            Cancelar
          </Button>
        )}
        <Button type="submit" loading={saving} className="flex-1">
          {editing ? 'Guardar cambios' : 'Guardar cliente'}
        </Button>
      </div>
    </form>
  );
}
