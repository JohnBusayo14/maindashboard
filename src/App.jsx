import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login        from './pages/Login.jsx';
import Dashboard    from './pages/Dashboard.jsx';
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
import Accounts     from './pages/Accounts.jsx';
import Users        from './pages/Users.jsx';
import Rewards      from './pages/Rewards.jsx';
import QuarterInfo  from './pages/QuarterInfo.jsx';
import Translations from './pages/Translations.jsx';
import Leaderboard  from './pages/Leaderboard.jsx';
import Approvals    from './pages/Approvals.jsx';
import Churches     from './pages/Churches.jsx';
import BookEntries  from './pages/BookEntries.jsx';
import BookManage   from './pages/BookManage.jsx';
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
import TriviaLevels       from './pages/games/TriviaLevels.jsx';
import TriviaQuestions    from './pages/games/TriviaQuestions.jsx';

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
            <Layout />
          </Guard>
        }
      >
        <Route index               element={<Dashboard />} />
        <Route path="units"        element={<Units />} />
        <Route path="lessons"      element={<Lessons />} />
        <Route path="quizzes"      element={<Quizzes />} />
        <Route path="hymns"        element={<Hymns />} />
        <Route path="quarter-info" element={<QuarterInfo />} />
        <Route path="translations" element={<Translations />} />
        <Route path="subscribers"  element={<Subscribers />} />
        <Route path="users"        element={<Users />} />
        <Route path="accounts"     element={<Accounts />} />
        <Route path="rewards"      element={<Rewards />} />
        <Route path="pricing"      element={<Pricing />} />
        <Route path="bank-transfers" element={<BankTransfers />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="approvals"    element={<Approvals />} />
        <Route path="churches"            element={<Churches />} />
        <Route path="books"                 element={<Navigate to="/" replace />} />
        <Route path="books/:bookId/manage"  element={<BookManage />} />
        <Route path="books/:bookId/entries" element={<BookEntries />} />
        <Route path="videos"              element={<Videos />} />
        <Route path="victory"             element={<VictoryMonth />} />
        <Route path="victory/day/:dayId"  element={<VictoryDayEditor />} />
        <Route path="victory/vigil/new"   element={<VictoryVigilEditor />} />
        <Route path="victory/vigil/:vigilId" element={<VictoryVigilEditor />} />
        <Route path="archive/books"         element={<ArchiveBooks />} />
        <Route path="archive/books/:bookId" element={<ArchiveChapters />} />
        <Route path="archive/categories"    element={<ArchiveCategories />} />
        <Route path="courses"                   element={<Courses />} />
        <Route path="courses/lessons"           element={<CourseLessons />} />
        <Route path="courses/lessons/:courseId" element={<CourseLessons />} />
        <Route path="courses/categories"        element={<CourseCategories />} />
        <Route path="assemblies"                element={<Assemblies />} />
        <Route path="games/levels"              element={<TriviaLevels />} />
        <Route path="games/questions"           element={<TriviaQuestions />} />
        <Route path="leaderboard"  element={<Leaderboard />} />
        <Route path="banners"      element={<Banners />} />
        <Route path="bible-verses" element={<BibleVerses />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
