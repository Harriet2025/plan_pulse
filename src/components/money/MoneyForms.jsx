import { useState } from 'react';
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ACCOUNT_KINDS, accountBalances, categoryChoices, formatMoney, titheOf } from '../../lib/money';
import { cn, localDate } from '../../lib/utils';
import { TwoTapButton } from '../ui';
import Dialog, { labelCls } from '../projects/Dialog';

// The Money dialogs: an entry (money in, money out, a move between accounts, or savings), an account, a savings
// goal and a budget. Each saves through AppContext, which shows any problem as a message and keeps the dialog open.

export const ENTRY_KINDS = [
  { id: 'EXPENSE', label: 'Money out' },
  { id: 'INCOME', label: 'Money in' },
  { id: 'TRANSFER', label: 'Move' },
  { id: 'SAVE', label: 'Save' },
  { id: 'UNSAVE', label: 'Take out' },
];
const amountProblem = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  if (String(v ?? '').trim() === '') return 'Type the amount.';
  return Number.isFinite(n) && n > 0 ? '' : 'The amount must be more than zero.';
};
const segment = (on) => cn('min-h-[38px] rounded-lg px-1 text-xs font-bold transition-colors', on ? 'bg-rust text-white' : 'text-charcoal hover:bg-panel');
const actions = 'mt-4 flex flex-wrap items-center gap-2';
const saveBtn = 'rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50';
const closeBtn = 'rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal';
const deleteBtn = 'ml-auto rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger';

/** Add or edit an entry. start: { kind, savingsId, accountId, amount, category, note } for a new one; entry: the one being edited. */
export function EntryForm({ entry, start = {}, onClose }) {
  const { money, createTx, updateTx, deleteTx, now } = useApp();
  const open = money.accounts.filter((a) => !a.archived || a.id === entry?.accountId || a.id === entry?.toAccountId);
  const savings = money.savings.filter((s) => !s.archived || s.id === entry?.savingsId);
  const [f, setF] = useState(() => ({
    kind: entry?.kind ?? start.kind ?? 'EXPENSE',
    amount: entry ? String(entry.amount) : start.amount ? String(start.amount) : '',
    date: entry?.date ?? localDate(now),
    accountId: String(entry?.accountId ?? start.accountId ?? open[0]?.id ?? ''),
    toAccountId: String(entry?.toAccountId ?? open.find((a) => String(a.id) !== String(entry?.accountId ?? start.accountId ?? open[0]?.id))?.id ?? ''),
    savingsId: String(entry?.savingsId ?? start.savingsId ?? savings[0]?.id ?? ''),
    category: entry?.category ?? start.category ?? '',
    note: entry?.note ?? start.note ?? '',
    saveAmount: '',
    saveTo: String(savings[0]?.id ?? ''),
  }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const hasCategory = f.kind === 'INCOME' || f.kind === 'EXPENSE';
  const canSplit = !entry && f.kind === 'INCOME' && savings.length > 0;
  const balances = accountBalances(money.accounts, money.tx);
  const amountNow = Number(String(f.amount).replace(/,/g, '')) || 0;
  const tithe = f.kind === 'INCOME' && money.tithe?.percent && amountNow > 0 && (!money.tithe.since || f.date >= money.tithe.since) ? titheOf(amountNow, money.tithe.percent) : 0;
  const choices = hasCategory ? categoryChoices(money.tx, f.kind).slice(0, 12) : [];
  const problem = amountProblem(f.amount)
    || (!f.accountId ? 'Add an account first.' : '')
    || (f.kind === 'TRANSFER' && (!f.toAccountId || f.toAccountId === f.accountId) ? 'Choose a different account to move the money to.' : '')
    || ((f.kind === 'SAVE' || f.kind === 'UNSAVE') && !f.savingsId ? 'Add a savings goal first (in Savings).' : '')
    || (!f.date ? 'Choose a date.' : '')
    || (canSplit && f.saveAmount.trim() && amountProblem(f.saveAmount) ? 'The amount to save must be more than zero.' : '')
    || (canSplit && f.saveAmount.trim() && Number(f.saveAmount.replace(/,/g, '')) > Number(f.amount.replace(/,/g, '')) ? 'You can save at most what came in.' : '');

  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    let ok = entry ? await updateTx(entry.id, f) : await createTx(f);
    if (ok && canSplit && f.saveAmount.trim()) ok = await createTx({ kind: 'SAVE', amount: f.saveAmount, date: f.date, accountId: f.accountId, savingsId: f.saveTo, note: '' });
    setBusy(false);
    if (ok) onClose();
  };
  const from = f.kind === 'UNSAVE' ? 'Into' : f.kind === 'INCOME' ? 'Into' : 'From';

  return (
    <Dialog title={entry ? 'Edit entry' : 'Add an entry'} onClose={onClose} onSubmit={save}>
      <fieldset className="mt-3">
        <legend className="sr-only">What happened</legend>
        <div className="grid grid-cols-5 gap-1 rounded-xl border border-oat bg-ivory p-1">
          {ENTRY_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={f.kind === k.id} onClick={() => setF((x) => ({ ...x, kind: k.id }))} className={segment(f.kind === k.id)}>{k.label}</button>)}
        </div>
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className={labelCls}>Amount ({money.currency})
          <input className="field mt-1 text-lg font-extrabold tabular-nums" inputMode="decimal" autoComplete="off" value={f.amount} onChange={set('amount')}
            placeholder="0.00" autoFocus={!entry} aria-invalid={tried && !!amountProblem(f.amount)} />
        </label>
        <label className={labelCls}>Date
          <input type="date" className="field mt-1" value={f.date} onChange={set('date')} />
        </label>
      </div>
      {tithe > 0 && <p className="mt-1.5 text-xs font-semibold text-rust-dark">Tithe on this ({money.tithe.percent}%): {formatMoney(tithe, money.currency)}</p>}

      <div className="mt-3 grid grid-cols-2 gap-2">
        {f.kind === 'UNSAVE' && (
          <label className={labelCls}>Out of
            <select className="field mt-1 !py-1.5" value={f.savingsId} onChange={set('savingsId')}>
              {savings.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        {open.length > 1 && open.length <= 6 ? (
          <fieldset className={cn('col-span-2', f.kind === 'TRANSFER' && 'col-span-1')}>
            <legend className={labelCls}>{f.kind === 'INCOME' ? 'Which account did it go into?' : f.kind === 'UNSAVE' ? 'Back into which account?' : f.kind === 'TRANSFER' ? 'From' : 'Which account did it come from?'}</legend>
            <div className="mt-1 flex flex-wrap gap-1">
              {open.map((a) => (
                <button key={a.id} type="button" aria-pressed={f.accountId === String(a.id)} onClick={() => setF((x) => ({ ...x, accountId: String(a.id), toAccountId: x.toAccountId === String(a.id) ? String(open.find((o) => o.id !== a.id)?.id ?? '') : x.toAccountId }))}
                  className={cn('rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold', f.accountId === String(a.id) ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-ivory text-charcoal hover:border-rust')}>
                  {a.name}<span className="block text-[10px] font-semibold tabular-nums text-muted">{formatMoney(balances.get(a.id) ?? 0, money.currency)}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <label className={labelCls}>{from}
            <select className="field mt-1 !py-1.5" value={f.accountId} onChange={set('accountId')}>
              {!open.length && <option value="">No accounts yet</option>}
              {open.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
        {f.kind === 'TRANSFER' && (
          <label className={labelCls}>To
            <select className="field mt-1 !py-1.5" value={f.toAccountId} onChange={set('toAccountId')}>
              {open.filter((a) => String(a.id) !== f.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
        {f.kind === 'SAVE' && (
          <label className={labelCls}>Into
            <select className="field mt-1 !py-1.5" value={f.savingsId} onChange={set('savingsId')}>
              {!savings.length && <option value="">No savings goals yet</option>}
              {savings.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {hasCategory && (
        <div className="mt-3">
          <label className={labelCls}>Category
            <input className="field mt-1 !py-1.5" value={f.category} onChange={set('category')} maxLength={40} placeholder="Other" list="moneyCats" />
          </label>
          <datalist id="moneyCats">{choices.map((c) => <option key={c} value={c} />)}</datalist>
          <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Pick a category">
            {choices.slice(0, 8).map((c) => (
              <button key={c} type="button" aria-pressed={f.category.toLowerCase() === c.toLowerCase()} onClick={() => setF((x) => ({ ...x, category: c }))}
                className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', f.category.toLowerCase() === c.toLowerCase() ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-ivory text-charcoal hover:border-rust')}>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {canSplit && (
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-oat bg-ivory p-2.5">
          <label className={labelCls}>Save part of it (optional)
            <input className="field mt-1 !py-1.5 tabular-nums" inputMode="decimal" value={f.saveAmount} onChange={set('saveAmount')} placeholder="0.00" />
          </label>
          <label className={labelCls}>Into
            <select className="field mt-1 !py-1.5" value={f.saveTo} onChange={set('saveTo')}>
              {savings.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
      )}

      <label className={cn(labelCls, 'mt-3')}>Note (optional)
        <input className="field mt-1 !py-1.5" value={f.note} onChange={set('note')} maxLength={200} placeholder={f.kind === 'EXPENSE' ? 'What was it for?' : ''} />
      </label>

      {tried && problem && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className={actions}>
        <button type="submit" disabled={busy} className={saveBtn}>{entry ? 'Save' : 'Add'}</button>
        <button type="button" onClick={onClose} className={closeBtn}>Cancel</button>
        {entry && <TwoTapButton icon={Trash2} label="Delete entry" confirmText="Tap again to delete" onConfirm={async () => { if (await deleteTx(entry.id)) onClose(); }} className={deleteBtn}>Delete</TwoTapButton>}
      </div>
    </Dialog>
  );
}

/** Add or edit an account. Only a name and kind: Daylo never asks for account, card or wallet numbers. */
export function AccountForm({ account, onClose }) {
  const { money, createAccount, updateAccount, archiveAccount, deleteAccount } = useApp();
  const [f, setF] = useState({ name: account?.name ?? '', kind: account?.kind ?? 'CASH', opening: account ? String(account.opening) : '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const entries = account ? money.tx.filter((t) => t.accountId === account.id || t.toAccountId === account.id).length : 0;
  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || busy) return;
    setBusy(true);
    const ok = account ? await updateAccount(account.id, f) : await createAccount(f);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Dialog title={account ? 'Account' : 'New account'} onClose={onClose} onSubmit={save}>
      <p className="mt-1 text-xs text-muted">Just a name, like Cash, MoMo or your bank. Never type account, card or wallet numbers here.</p>
      <label className={cn(labelCls, 'mt-3')}>Name
        <input className="field mt-1" value={f.name} onChange={set('name')} maxLength={40} placeholder="MoMo" autoFocus={!account} />
      </label>
      <fieldset className="mt-3">
        <legend className={labelCls}>Kind</legend>
        <div className="mt-1 grid grid-cols-4 gap-1 rounded-xl border border-oat bg-ivory p-1">
          {ACCOUNT_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={f.kind === k.id} onClick={() => setF((x) => ({ ...x, kind: k.id }))} className={segment(f.kind === k.id)}>{k.label}</button>)}
        </div>
      </fieldset>
      <label className={cn(labelCls, 'mt-3')}>Starting balance ({money.currency})
        <input className="field mt-1 tabular-nums" inputMode="decimal" value={f.opening} onChange={set('opening')} placeholder="0.00" />
        <span className="mt-1 block font-normal">What was in it when you started tracking. Entries add and take away from this.</span>
      </label>
      <div className={actions}>
        <button type="submit" disabled={busy || !f.name.trim()} className={saveBtn}>Save</button>
        <button type="button" onClick={onClose} className={closeBtn}>Cancel</button>
        {account && (
          <>
            <button type="button" onClick={async () => { if (await archiveAccount(account.id, !account.archived)) onClose(); }}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">
              {account.archived ? <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" /> : <Archive className="h-3.5 w-3.5" aria-hidden="true" />}{account.archived ? 'Use again' : 'Archive'}
            </button>
            <TwoTapButton icon={Trash2} label="Delete account" confirmText={entries ? `Tap again: delete with ${entries} entr${entries === 1 ? 'y' : 'ies'}` : 'Tap again to delete'}
              onConfirm={async () => { if (await deleteAccount(account.id)) onClose(); }} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete</TwoTapButton>
          </>
        )}
      </div>
    </Dialog>
  );
}

const ICONS = ['🎯', '💻', '📱', '🏠', '🚗', '🎓', '✈️', '💍', '☂️', '🎁', '🛒', '💼'];

/** Add or edit a savings goal, optionally tied to one of the user's Daylo goals. */
export function SavingsForm({ saving, onClose }) {
  const { money, goals, createSavings, updateSavings, deleteSavings } = useApp();
  const linkable = goals.filter((g) => g.kind !== 'project' && (g.status === 'ACTIVE' || g.id === saving?.goalId));
  const [f, setF] = useState({
    name: saving?.name ?? '', target: saving ? String(saving.target) : '', targetDate: saving?.targetDate ?? '',
    goalId: saving?.goalId ? String(saving.goalId) : '', icon: saving?.icon ?? '🎯',
  });
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const problem = !f.name.trim() ? 'Give it a name.' : amountProblem(f.target).replace('amount', 'target');
  const moves = saving ? money.tx.filter((t) => t.savingsId === saving.id).length : 0;
  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    const ok = saving ? await updateSavings(saving.id, f) : await createSavings(f);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Dialog title={saving ? 'Savings goal' : 'New savings goal'} onClose={onClose} onSubmit={save}>
      <div className="mt-3 flex gap-2">
        <label className={cn(labelCls, 'min-w-0 flex-1')}>What it's for
          <input className="field mt-1" value={f.name} onChange={set('name')} maxLength={80} placeholder="New laptop" autoFocus={!saving} />
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className={labelCls}>Icon</legend>
        <div className="mt-1 flex flex-wrap gap-1">
          {ICONS.map((i) => (
            <button key={i} type="button" aria-pressed={f.icon === i} aria-label={`Icon ${i}`} onClick={() => setF((x) => ({ ...x, icon: i }))}
              className={cn('grid h-9 w-9 place-items-center rounded-lg border text-lg', f.icon === i ? 'border-rust bg-rust/10' : 'border-oat bg-ivory hover:border-rust')}>{i}</button>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className={labelCls}>Total to reach ({money.currency})
          <input className="field mt-1 tabular-nums" inputMode="decimal" value={f.target} onChange={set('target')} placeholder="2000" />
        </label>
        <label className={labelCls}>By (optional)
          <input type="date" className="field mt-1" value={f.targetDate} onChange={set('targetDate')} />
        </label>
      </div>
      <p className="mt-1 text-[11px] text-muted">It's one total, not a weekly or monthly amount. Add a date and Daylo works out how much to put in each month.</p>
      <label className={cn(labelCls, 'mt-3')}>Part of a goal (optional)
        <select className="field mt-1 !py-1.5" value={f.goalId} onChange={set('goalId')}>
          <option value="">Not tied to a goal</option>
          {linkable.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
        <span className="mt-1 block font-normal">Tie it to a goal, and you can open the goal from here.</span>
      </label>
      {tried && problem && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className={actions}>
        <button type="submit" disabled={busy} className={saveBtn}>Save</button>
        <button type="button" onClick={onClose} className={closeBtn}>Cancel</button>
        {saving && (
          <TwoTapButton icon={Trash2} label="Delete savings goal" confirmText={moves ? 'Tap again: its money goes back to your accounts' : 'Tap again to delete'}
            onConfirm={async () => { if (await deleteSavings(saving.id)) onClose(); }} className={deleteBtn}>Delete</TwoTapButton>
        )}
      </div>
    </Dialog>
  );
}

/** Add or edit a monthly budget for one spending category. */
export function BudgetForm({ budget, category = '', onClose }) {
  const { money, saveBudget, deleteBudget } = useApp();
  const [f, setF] = useState({ category: budget?.category ?? category, limit: budget ? String(budget.limit) : '' });
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const taken = new Set(money.budgets.filter((b) => b.id !== budget?.id).map((b) => b.category.toLowerCase()));
  const choices = categoryChoices(money.tx, 'EXPENSE').filter((c) => !taken.has(c.toLowerCase()));
  const problem = !f.category.trim() ? 'Choose a category.' : taken.has(f.category.trim().toLowerCase()) ? 'That category already has a budget.' : amountProblem(f.limit).replace('amount', 'limit');
  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    const ok = await saveBudget(budget?.id ?? null, f);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Dialog title={budget ? 'Budget' : 'New budget'} onClose={onClose} onSubmit={save}>
      <p className="mt-1 text-xs text-muted">The most you want to spend on one thing each month. Daylo tells you when you get close.</p>
      <label className={cn(labelCls, 'mt-3')}>Category
        <input className="field mt-1" value={f.category} onChange={(e) => setF((x) => ({ ...x, category: e.target.value }))} maxLength={40} list="budgetCats" autoFocus={!budget} placeholder="Food" />
      </label>
      <datalist id="budgetCats">{choices.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Pick a category">
        {choices.slice(0, 8).map((c) => (
          <button key={c} type="button" aria-pressed={f.category === c} onClick={() => setF((x) => ({ ...x, category: c }))}
            className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', f.category === c ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-ivory text-charcoal hover:border-rust')}>{c}</button>
        ))}
      </div>
      <label className={cn(labelCls, 'mt-3')}>Each month, at most ({money.currency})
        <input className="field mt-1 tabular-nums" inputMode="decimal" value={f.limit} onChange={(e) => setF((x) => ({ ...x, limit: e.target.value }))} placeholder="500" />
      </label>
      {tried && problem && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className={actions}>
        <button type="submit" disabled={busy} className={saveBtn}>Save</button>
        <button type="button" onClick={onClose} className={closeBtn}>Cancel</button>
        {budget && <TwoTapButton icon={Trash2} label="Remove budget" confirmText="Tap again to remove" onConfirm={async () => { if (await deleteBudget(budget.id)) onClose(); }} className={deleteBtn}>Remove</TwoTapButton>}
      </div>
    </Dialog>
  );
}

