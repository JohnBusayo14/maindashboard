// pages/courses/CourseCategories.jsx
// Church Courses › Categories: how the app groups courses (Foundation Class,
// Workers’ Training, Baptismal Class…). API: /api/admin/courses/categories.
import CategoryManager from '../../components/CategoryManager.jsx';

export default function CourseCategories() {
  return (
    <CategoryManager
      section="Church Courses"
      path="/api/admin/courses/categories"
      count="course_count"
      noun="course"
      intro="The groups of the Courses page in the app, in this order. Hidden categories and their courses don’t show in the app."
    />
  );
}
