import { PACKAGING_FORMATS, type PackagingBrief } from "@/lib/packaging";

export function SavedBrief({ brief }: { brief: PackagingBrief }) {
  const fields = [
    ["Brand", brief.brandName], ["Product", brief.productName], ["Format", PACKAGING_FORMATS[brief.format]],
    ["Description", brief.description], ["Required copy", brief.requiredCopy], ["Audience", brief.audience],
    ["Typography", brief.typography], ["Visual direction", brief.visualDirection], ["Constraints", brief.constraints], ["Website", brief.website],
  ];
  return <div className="packaging-saved-brief">
    <dl>{fields.map(([label, value]) => value ? <div key={label}><dt>{label}</dt><dd>{value}</dd></div> : null)}</dl>
    {brief.palette.length > 0 && <div><h4>Palette</h4><ul className="packaging-saved-colors">{brief.palette.map((color, index) => <li key={index}><span style={{ backgroundColor: color }} aria-hidden="true" />{color}</li>)}</ul></div>}
    {brief.referenceId && <div><h4>Reference image</h4><img className="packaging-saved-reference" src={`/api/packaging/reference/${brief.referenceId}`} alt="Reference used for this concept" /></div>}
    {brief.sourceText && <details><summary>Original source text</summary><p>{brief.sourceText}</p></details>}
  </div>;
}
