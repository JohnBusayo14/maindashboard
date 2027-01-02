import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import AppShell from './components/ui/AppShell.jsx';
import SettingsLayout from './components/ui/SettingsLayout.jsx';
import Library      from './pages/Library.jsx';
import Connection   from './pages/settings/Connection.jsx';
import General      from './pages/settings/General.jsx';
import Payments     from './pages/settings/Payments.jsx';
import Email        from './pages/settings/Email.jsx';
import Login        from './pages/Login.jsx';
import Overview     from './pages/Overview.jsx';
import Units        from './pages/Units.jsx';
import Lessons      from './pages/Lessons.jsx';
import Quizzes      from './pages/Quizzes.jsx';
import Hymns        from './pages/Hymns.jsx';
import BibleVerses  from './pages/BibleVerses.jsx';
import Banners      from './pages/Banners.jsx';
import Pricing      from './pages/Pricing.jsx';
import BankTransfers from './pages/BankTransfers.jsx';
import Notifications from './pages/Notifications.jsx';
import Subscribers  from './pages/Subscribers.jsx';
import Users, { UsersActivity } from './pages/Users.jsx';
import Rewards      from './pages/Rewards.jsx';
import QuarterInfo  from './pages/QuarterInfo.jsx';
import Translations from './pages/Translations.jsx';
import Leaderboard  from './pages/Leaderboard.jsx';
import Approvals    from './pages/Approvals.jsx';
import Churches     from './pages/Churches.jsx';
import BookPage from './pages/book/BookPage.jsx';
import Videos       from './pages/Videos.jsx';
import VictoryMonth       from './pages/victory/VictoryMonth.jsx';
import VictoryDayEditor   from './pages/victory/VictoryDayEditor.jsx';
import VictoryVigilEditor from './pages/victory/VictoryVigilEditor.jsx';
import ArchiveBooks       from './pages/archive/ArchiveBooks.jsx';
import ArchiveChapters    from './pages/archive/ArchiveChapters.jsx';
import ArchiveCategories  from './pages/archive/ArchiveCategories.jsx';
import Courses            from './pages/courses/Courses.jsx';
import CourseLessons      from './pages/courses/CourseLessons.jsx';
import CourseCategories   from './pages/courses/CourseCategories.jsx';
import Assemblies         from './pages/directory/Assemblies.jsx';
import ChurchUpdates      from './pages/directory/ChurchUpdates.jsx';
import TriviaLevels       from './pages/games/TriviaLevels.jsx';
import TriviaQuestions    from './pages/games/TriviaQuestions.jsx';

// Old address → new address, keeping the :params.
function Moved({ to }) {
  const params = useParams();
  return <Navigate to={to.replace(/:(\w+)/g, (_, k) => params[k] ?? '')} replace />;
}

const Guard = ({ children }) => {
  const { isAuthed } = useAuth();
  return isAuthed ? children : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <Guard>
            <AppShell />
          </Guard>
        }
      >
        <Route index element={<Overview />} />

        {/* Content */}
        <Route path="library"                  element={<Library />} />
        <Route path="library/:bookId"          element={<BookPage />} />
        <Route path="library/:bookId/settings" element={<BookPage tab="settings" />} />
        <Route path="library/:bookId/entries"  element={<Moved to="/library/:bookId" />} />
        <Route path="sunday-school"            element={<Navigate to="/sunday-school/units" replace />} />
        <Route path="sunday-school/units"      element={<Units />} />
        <Route path="sunday-school/lessons"    element={<Lessons />} />
        <Route path="sunday-school/quizzes"    element={<Quizzes />} />
        <Route path="sunday-school/quarters"   element={<QuarterInfo />} />
        <Route path="sunday-school/verses"     element={<BibleVerses />} />
        <Route path="prayer-bulletin"                 element={<VictoryMonth />} />
        <Route path="prayer-bulletin/day/:dayId"      element={<VictoryDayEditor />} />
        <Route path="prayer-bulletin/vigil/new"       element={<VictoryVigilEditor />} />
        <Route path="prayer-bulletin/vigil/:vigilId"  element={<VictoryVigilEditor />} />
        <Route path="hymns"        element={<Hymns />} />
        <Route path="archive/books"         element={<ArchiveBooks />} />
        <Route path="archive/books/:bookId" element={<ArchiveChapters />} />
        <Route path="archive/categories"    element={<ArchiveCategories />} />
        <Route path="courses"                   element={<Courses />} />
        <Route path="courses/lessons"           element={<CourseLessons />} />
        <Route path="courses/lessons/:courseId" element={<CourseLessons />} />
        <Route path="courses/categories"        element={<CourseCategories />} />
        <Route path="games/levels"              element={<TriviaLevels />} />
        <Route path="games/questions"           element={<TriviaQuestions />} />
        <Route path="videos"       element={<Videos />} />
        <Route path="translations" element={<Translations />} />

        {/* People */}
        <Route path="users"        element={<Users />} />
        <Route path="users/activity" element={<UsersActivity />} />
        <Route path="churches"     element={<Churches />} />
        <Route path="approvals"    element={<Approvals />} />
        <Route path="assemblies"   element={<Assemblies />} />
        <Route path="assemblies/updates" element={<ChurchUpdates />} />

        {/* Money */}
        <Route path="subscribers"    element={<Subscribers />} />
        <Route path="bank-transfers" element={<BankTransfers />} />
        <Route path="pricing"        element={<Pricing />} />
        <Route path="banners"        element={<Banners />} />

        {/* Engagement */}
        <Route path="notifications" element={<Notifications />} />
        <Route path="rewards"       element={<Rewards />} />
        <Route path="leaderboard"   element={<Leaderboard />} />

        {/* Settings */}
        <Route path="settings" element={<SettingsLayout />}>
          <Route index             element={<Navigate to="/settings/general" replace />} />
          <Route path="general"    element={<General />} />
          <Route path="payments"   element={<Payments />} />
          <Route path="email"      element={<Email />} />
          <Route path="connection" element={<Connection />} />
        </Route>

        {/* Old addresses */}
        <Route path="units"        element={<Navigate to="/sunday-school/units" replace />} />
        <Route path="lessons"      element={<Navigate to="/sunday-school/lessons" replace />} />
        <Route path="quizzes"      element={<Navigate to="/sunday-school/quizzes" replace />} />
        <Route path="quarter-info" element={<Navigate to="/sunday-school/quarters" replace />} />
        <Route path="bible-verses" element={<Navigate to="/sunday-school/verses" replace />} />
        <Route path="accounts"     element={<Navigate to="/users" replace />} />
        <Route path="books"                 element={<Navigate to="/library" replace />} />
        <Route path="books/:bookId/manage"  element={<Moved to="/library/:bookId" />} />
        <Route path="books/:bookId/entries" element={<Moved to="/library/:bookId" />} />
        <Route path="victory"               element={<Navigate to="/prayer-bulletin" replace />} />
        <Route path="victory/day/:dayId"    element={<Moved to="/prayer-bulletin/day/:dayId" />} />
        <Route path="victory/vigil/:vigilId" element={<Moved to="/prayer-bulletin/vigil/:vigilId" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
