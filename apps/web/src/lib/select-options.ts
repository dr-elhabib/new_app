/**
 * Option shapes shared by the service layer (which builds option lists, clean-code-frontend §4)
 * and the select widgets that render them. Kept in `lib/` so services never import from
 * `components/`.
 */

/** One choice in an `OdooMany2One` picker. */
export interface Many2OneOption {
  id: string;
  label: string;
}
