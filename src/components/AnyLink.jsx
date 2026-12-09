// A link that renders as react-router's <Link> in the app and as a plain <a>
// in the build-time prerender, where there is no Router. Pages shared between
// the two (HomeLanding, Footer) take the component to use as a prop and pass it
// here, so the choice is made once per page rather than per link.
export default function AnyLink({ as: As = 'a', to, ...rest }) {
  return As === 'a' ? <a href={to} {...rest} /> : <As to={to} {...rest} />;
}
