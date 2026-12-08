import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_PACKAGING_BRIEF, PACKAGING_DIRECTIONS, packagingBriefFromMarkdown, packagingBriefMarkdown, packagingPrompt, readPackagingBrief, restorePackagingDraft } from "./packaging";

const markdown = `# Fieldwork packaging brief
Brand: Fieldwork
Product: Citrus hand wash
Format: refill pouch
Audience: Design-conscious households
## Description
A concentrated hand wash in a refill pouch.
## Required copy
Fieldwork
Citrus hand wash
500 ml
## Visual direction
Fresh, graphic and calm. Use #164a3d with #f4ecd8.
## Constraints
No certification marks or invented claims.
`;

test("a client Markdown brief keeps multi-line copy, packaging type and constraints", () => {
  const brief = packagingBriefFromMarkdown(markdown);
  assert.equal(brief.brandName, "Fieldwork"); assert.equal(brief.productName, "Citrus hand wash"); assert.equal(brief.format, "pouch");
  assert.equal(brief.requiredCopy, "Fieldwork\nCitrus hand wash\n500 ml");
  assert.equal(brief.description, "A concentrated hand wash in a refill pouch.");
  assert.deepEqual(brief.palette, ["#164a3d", "#f4ecd8"]);
  assert.equal(readPackagingBrief(brief).sourceText, markdown.trim());
});
test("empty briefs and malformed required fields are refused before spending", () => {
  assert.throws(()=>packagingBriefFromMarkdown(""));
  assert.throws(()=>readPackagingBrief(EMPTY_PACKAGING_BRIEF), /brand name/);
  const good=packagingBriefFromMarkdown(markdown);
  assert.throws(()=>readPackagingBrief({...good,format:"__proto__"}));
  assert.throws(()=>readPackagingBrief({...good,palette:["red"]}));
  assert.throws(()=>readPackagingBrief({...good,website:"file:///etc/passwd"}));
  assert.throws(()=>readPackagingBrief({...good,referenceId:"../../secret"}));
});
test("directions are distinct compositions while keeping the reviewed product, copy and palette", () => {
  const brief=packagingBriefFromMarkdown(markdown);
  const prompts=PACKAGING_DIRECTIONS.map(d=>packagingPrompt({brief,direction:d.id,parentId:null,feedback:""}));
  assert.equal(new Set(prompts).size,3);
  for(const prompt of prompts){assert.ok(prompt.includes('Citrus hand wash'));assert.ok(prompt.includes('#164a3d'));assert.ok(prompt.includes('500 ml'));assert.ok(prompt.includes('Do not add unprovided claims'));}
  assert.ok(prompts[0].includes('negative space'));assert.ok(prompts[1].includes('wraps around'));assert.ok(prompts[2].includes('embossed'));
});
test("a refinement explicitly edits the selected image and includes revision instructions", () => {
  const prompt=packagingPrompt({brief:packagingBriefFromMarkdown(markdown),direction:"essential",parentId:"parent",feedback:"Keep the hierarchy; deepen the green."});
  assert.ok(prompt.startsWith('Refine the supplied packaging concept.'));
  assert.ok(prompt.includes('Keep the hierarchy; deepen the green.'));
  assert.ok(packagingBriefMarkdown(packagingBriefFromMarkdown(markdown)).includes('## Required copy'));
});

test("unfinished and malformed browser drafts restore safely without discarding valid work", () => {
  assert.deepEqual(restorePackagingDraft(null),EMPTY_PACKAGING_BRIEF);
  const draft=restorePackagingDraft({brandName:"Fieldwork",palette:"wrong type",format:"toString",referenceId:"../file"});
  assert.equal(draft.brandName,"Fieldwork");assert.deepEqual(draft.palette,[]);assert.equal(draft.format,"carton");assert.equal(draft.referenceId,null);
  assert.equal(restorePackagingDraft({...draft,description:""}).description,"");
});
