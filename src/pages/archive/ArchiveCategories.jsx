// pages/archive/ArchiveCategories.jsx
// GOFAMINT Archive › Categories: the shelves the app groups archive books by
// (Evangelism, Prayer, GOFAMINT Bylaws…). API: /api/admin/archive/categories.
import CategoryManager from '../../components/CategoryManager.jsx';

export { CATEGORY_ICONS } from '../../components/CategoryManager.jsx';

export default function ArchiveCategories() {
  return (
    <CategoryManager
      section="GOFAMINT Archive"
      path="/api/admin/archive/categories"
      count="book_count"
      noun="book"
      intro="The shelves of the Archive in the app, in this order. Hidden categories and their books don’t show in the app."
    />
  );
}
