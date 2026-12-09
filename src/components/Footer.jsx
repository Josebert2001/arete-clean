import { Link } from 'react-router-dom';
import { trackMeta } from '../data/trackMeta';
import AnyLink from './AnyLink';

// `LinkAs` is react-router's Link in the app; the build-time prerender passes
// 'a', because it renders this same footer with no Router (PrerenderFrame).
export default function Footer({ LinkAs = Link }) {
  const totalModules = Object.values(trackMeta).reduce((sum, t) => sum + t.moduleCount, 0);
  return (
    <footer className="border-t border-coffee-200 mt-20 bg-cream/50">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <img src="/arete.svg" alt="Areté logo" className="w-8 h-8 rounded-md" />
              <span className="font-display text-lg font-bold text-ink">Areté</span>
            </div>
            <p className="text-sm text-coffee-700 leading-relaxed">
              Cybersecurity and coding practice for learners everywhere, alongside University of Uyo course resources and study tools. Independent, and not affiliated with the university.
            </p>
            <p className="text-xs text-coffee-600 mt-3 italic font-display">ἀρετή · Greek for "excellence through practice"</p>
          </div>

          <div>
            <h4 className="font-display font-bold text-ink mb-3">What's inside</h4>
            <ul className="space-y-2 text-sm text-coffee-700">
              <li><AnyLink as={LinkAs} to="/cybersecurity" className="underline underline-offset-4 hover:text-ink">Cybersecurity learning · Team pilot inquiries</AnyLink></li>
              <li>Foundation courses + Cybersecurity &amp; Data Science · 100L to 400L</li>
              <li>Java · Python · C interactive tracks</li>
              <li>{totalModules} modules · quizzes · playgrounds</li>
              <li>AI Tutor · Code Lab</li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-bold text-ink mb-3">Built by</h4>
            <div className="space-y-3 text-sm text-coffee-700 leading-relaxed">
              <p>
                <span className="font-medium text-ink">Josebert</span><br/>
                Director of Software & Hardware
              </p>
              <p>
                <span className="font-medium text-ink">Barry</span><br/>
                Director of Academic
              </p>
              <p className="text-coffee-600">Cybersecurity Dept., UniUyo</p>
            </div>
          </div>
        </div>

        <div className="border-t border-coffee-200 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-coffee-700">
          <p>© {new Date().getFullYear()} Areté by JRsolvy. Built for learners, everywhere.</p>
          <div className="flex items-center gap-4">
            <AnyLink as={LinkAs} to="/about" className="hover:text-ink transition-colors">About</AnyLink>
            <AnyLink as={LinkAs} to="/privacy" className="hover:text-ink transition-colors">Privacy Policy</AnyLink>
            <AnyLink as={LinkAs} to="/terms" className="hover:text-ink transition-colors">Terms of Service</AnyLink>
            <a href="https://github.com/Josebert2001/arete-clean/security/policy" className="hover:text-ink transition-colors">Security policy</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
