/**
 * Turn data into JSON that is safe to place inside a <script> tag.
 * Replacing "<" prevents a value like "</script><script>..." from ever
 * closing the tag early (an XSS vector).
 */
export const toSafeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");