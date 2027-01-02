// SectionHeader — the page header for a section with several pages (GOFAMINT
// Archive, Church Courses, Bible Games): the title plus link tabs for the
// section's pages, taken from nav.js so the sidebar and the tabs agree.
import PageHeader from './PageHeader.jsx';
import Tabs from './Tabs.jsx';
import { NAV } from '../../nav.js';

function sectionOf(base) {
  for (const g of NAV) for (const it of g.items) if (it.base === base) return it;
  return null;
}

export default function SectionHeader({ base, title, description, actions, children }) {
  const section = sectionOf(base);
  const tabs = (section?.children || []).map((c) => ({ to: c.to, end: c.end, label: c.label }));
  return (
    <PageHeader title={title} description={description} actions={actions}>
      {tabs.length > 1 && <Tabs label={section.label} tabs={tabs} />}
      {children}
    </PageHeader>
  );
}
