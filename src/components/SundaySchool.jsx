// Shared pieces of the Sunday School pages: the header with tabs for the five
// pages, and the age-group picker, remembered while you move between them.
import { useState } from 'react';
import PageHeader from './ui/PageHeader.jsx';
import Tabs from './ui/Tabs.jsx';
import Segmented from './ui/Segmented.jsx';
import { CATEGORIES } from '../constants.js';

const TABS = [
  { to: '/sunday-school/units', label: 'Units' },
  { to: '/sunday-school/lessons', label: 'Lessons' },
  { to: '/sunday-school/quizzes', label: 'Quizzes' },
  { to: '/sunday-school/quarters', label: 'Quarters' },
  { to: '/sunday-school/verses', label: 'Bible verses' },
];

export function SundaySchoolHeader({ title, description, actions }) {
  return (
    <PageHeader title={title} description={description} actions={actions}>
      <Tabs label="Sunday School" tabs={TABS} />
    </PageHeader>
  );
}

const KEY = 'gospelar_ss_class';

/** The chosen age group (children, intermediate, youth, adult). */
export function useClassChoice(fallback = 'adult') {
  const [cls, setCls] = useState(() => {
    try { const v = sessionStorage.getItem(KEY); if (CATEGORIES.some((c) => c.id === v)) return v; } catch { /* ignore */ }
    return fallback;
  });
  const set = (v) => { setCls(v); try { sessionStorage.setItem(KEY, v); } catch { /* ignore */ } };
  return [cls, set];
}

export function ClassPicker({ value, onChange, counts }) {
  return (
    <Segmented label="Age group" value={value} onChange={onChange}
      options={CATEGORIES.map((c) => ({ value: c.id, label: c.label, dot: c.color, count: counts?.[c.id] }))} />
  );
}

export const classLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;
