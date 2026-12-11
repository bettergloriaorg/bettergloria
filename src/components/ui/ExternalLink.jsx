// A link to another website. It opens in a new tab, and the CSS rule for
// a[target="_blank"] (see app.css) adds the small "external" icon and the
// spoken ", opens in a new tab", so every such link is announced the same way.
// Use this instead of a plain <a> for any address outside this site.

export default function ExternalLink({ children, ...rest }) {
  return (
    <a target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}
