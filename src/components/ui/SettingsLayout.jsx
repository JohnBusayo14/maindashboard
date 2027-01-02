// SettingsLayout — the Settings area: a secondary menu on the left (tabs on
// phones) and the chosen settings page on the right.
import { NavLink, Outlet } from 'react-router-dom';
import { SETTINGS_NAV } from '../../nav.js';
import PageHeader, { Page } from './PageHeader.jsx';
import Tabs from './Tabs.jsx';

export default function SettingsLayout() {
  return (
    <Page>
      <PageHeader title="Settings" description="How the app behaves for everyone, payments, email and this console’s connection." />
      <div className="md:hidden">
        <Tabs label="Settings" tabs={SETTINGS_NAV.map((s) => ({ to: s.to, label: s.label }))} className="mb-6" />
      </div>
      <div className="flex gap-10">
        <nav aria-label="Settings" className="hidden w-48 shrink-0 md:block">
          <ul className="flex flex-col gap-0.5">
            {SETTINGS_NAV.map((s) => (
              <li key={s.to}>
                <NavLink to={s.to}
                  className={({ isActive }) => `flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium ${isActive ? 'bg-zinc-150 text-ink' : 'text-zinc-600 hover:bg-zinc-100 hover:text-ink'}`}>
                  <s.icon className="h-4 w-4" aria-hidden="true" />{s.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 flex-1 space-y-6">
          <Outlet />
        </div>
      </div>
    </Page>
  );
}
