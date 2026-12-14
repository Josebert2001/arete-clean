import CareerExplorer from '../components/CareerExplorer';
import { usePageTitle } from '../utils/usePageTitle';

export default function Careers() {
  usePageTitle('Find your cybersecurity career direction');
  return <CareerExplorer />;
}
