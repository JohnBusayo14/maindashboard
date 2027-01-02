// Sheet — the editor for one record (a lesson, a unit, a hymn…). Same props
// as Modal, drawn as a Drawer so the list stays in view behind it.
import Drawer from './Drawer.jsx';

const WIDTH = { sm: 'md', md: 'md', lg: 'lg', xl: 'xl', '2xl': '2xl' };

export default function Sheet({ size = 'lg', ...props }) {
  return <Drawer width={WIDTH[size] || 'lg'} {...props} />;
}
