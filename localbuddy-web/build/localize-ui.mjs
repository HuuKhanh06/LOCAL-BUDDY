import { parse } from '@babel/parser';
import path from 'node:path';

const visibleAttributes = new Set(['title', 'label', 'placeholder', 'aria-label', 'alt', 'description', 'message', 'error', 'actionText', 'helperText', 'hint']);
const visibleFields = new Set(['title', 'headline', 'label', 'description', 'desc', 'destination', 'headline', 'shortTitle', 'tag', 'q', 'a', 'message']);
const vietnamese = /[\u00C0-\u00FF\u0102-\u01B0\u1EA0-\u1EF9]/u;
const uiFile = /\/src\/(?:pages\/|components\/|layouts\/|routes\/).+\.tsx$/;

function cleanText(text) {
  return text.split(/\r?\n/).map((line, i, all) => {
    const normalized = line.replaceAll('\t', ' ');
    return (i ? normalized.trimStart() : normalized).replace(i < all.length - 1 ? / +$/ : /$^/, '');
  }).filter(Boolean).join(' ');
}

export function inspectUi(code, filename, rewrite = false) {
  const id = filename.replaceAll('\\', '/');
  const isLabels = id.endsWith('/src/utils/statusLabels.ts');
  const isDictionary = id.endsWith('/src/i18n/index.ts');
  const isCatalog = id.endsWith('/src/data/mockData.ts');
  const isBookingContext = id.endsWith('/src/context/BookingContext.tsx');
  if (!uiFile.test(id) && !isLabels && !isDictionary && !isCatalog && !isBookingContext) return { messages: [] };
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const messages = new Set();
  const edits = [];
  const components = new Set();
  const record = (value) => {
    const key = value.trim();
    if (!vietnamese.test(key) || /^https?:/.test(key) || /@[^ ]+\.[a-z]+/i.test(key)) return false;
    messages.add(key);
    return true;
  };
  function edit(node, text, component) {
    if (!rewrite || !component) return;
    edits.push([node.start, node.end, text]);
    components.add(component);
  }
  function expression(node, component, allowValue = false) {
    if (!node) return;
    if (node.type === 'StringLiteral') {
      if (record(node.value)) edit(node, `lbText(${JSON.stringify(node.value)})`, component);
    } else if (node.type === 'TemplateLiteral') {
      const pattern = node.quasis.map((part, index) => part.value.cooked + (index < node.expressions.length ? `{{v${index}}}` : '')).join('');
      if (record(pattern)) {
        const values = node.expressions.map(part => `(${code.slice(part.start, part.end)})`).join(', ');
        edit(node, `lbText(${JSON.stringify(pattern)}${values ? `, [${values}]` : ''})`, component);
      }
    } else if (node.type === 'ConditionalExpression') {
      expression(node.consequent, component, allowValue);
      expression(node.alternate, component, allowValue);
    } else if (node.type === 'LogicalExpression') {
      if (node.operator !== '&&') expression(node.left, component, allowValue);
      expression(node.right, component, allowValue);
    } else if (allowValue && (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression' || node.type === 'Identifier')) {
      // Translate a rendered string only if it exactly matches a known UI message.
      edit(node, `lbValue(${code.slice(node.start, node.end)})`, component);
    }
  }
  function walk(node, parent, component) {
    if (!node || typeof node.type !== 'string') return;
    if (isBookingContext && node.type === 'CallExpression' && node.callee.name === 'notificationText') {
      expression(node.arguments[0], null);
    }
    if (isCatalog && node.type === 'VariableDeclarator' &&
        ['DANANG_AREAS', 'GUIDE_LANGUAGES', 'GUIDE_SKILLS'].includes(node.id.name)) {
      for (const item of node.init.elements) {
        if (item.type === 'StringLiteral') record(item.value);
      }
    }
    if (isCatalog && node.type === 'ObjectProperty' && node.value.type === 'StringLiteral' &&
        ['tagline', 'bio'].includes(node.key.name)) record(node.value.value);
    if (parent?.type === 'VariableDeclarator' && /^[A-Z]/.test(parent.id.name || '') && /^(ArrowFunctionExpression|FunctionExpression)$/.test(node.type)) component = node;
    if (node.type === 'FunctionDeclaration' && /^[A-Z]/.test(node.id?.name || '')) component = node;
    if (node.type === 'JSXText') {
      const text = cleanText(node.value);
      if (record(text)) edit(node, `{lbText(${JSON.stringify(text)})}`, component);
      return;
    }
    if (node.type === 'JSXAttribute' && visibleAttributes.has(node.name.name)) {
      if (node.value?.type === 'StringLiteral') {
        if (record(node.value.value)) edit(node.value, `{lbText(${JSON.stringify(node.value.value)})}`, component);
        return;
      }
      if (node.value?.type === 'JSXExpressionContainer' && node.value.expression.type !== 'JSXElement') {
        expression(node.value.expression, component, true);
        return;
      }
    }
    if (node.type === 'JSXExpressionContainer' && (parent.type === 'JSXElement' || parent.type === 'JSXFragment')) {
      expression(node.expression, component, true);
      if (['StringLiteral', 'TemplateLiteral', 'MemberExpression', 'OptionalMemberExpression', 'Identifier'].includes(node.expression.type)) return;
    }
    if (!isCatalog && !isBookingContext && node.type === 'ObjectProperty' && node.value.type === 'StringLiteral' && (isLabels || isDictionary || visibleFields.has(node.key.name || node.key.value))) record(node.value.value);
    if (node.type === 'CallExpression' && (
      ['showToast', 'alert', 'confirm'].includes(node.callee.name) ||
      (id.endsWith('/BookingFormPage.tsx') && node.callee.name === 'setErrorMsg')
    )) expression(node.arguments[0], component);
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(item => walk(item, node, component));
      else if (child && typeof child === 'object') walk(child, node, component);
    }
  }
  walk(ast, null, null);
  if (!edits.length) return { messages: [...messages] };
  for (const { body } of components) {
    const hook = 'const { text: lbText, value: lbValue } = useLocalBuddyText();';
    if (body.type === 'BlockStatement') edits.push([body.start + 1, body.start + 1, hook]);
    else {
      // Keep existing parentheses around concise JSX arrow bodies.
      const start = body.extra?.parenthesized ? body.extra.parenStart : body.start;
      const end = body.extra?.parenthesized ? code.indexOf(')', body.end) + 1 : body.end;
      edits.push([start, start, `{${hook}return `], [end, end, ';}']);
    }
  }
  let result = code;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])) result = result.slice(0, start) + text + result.slice(end);
  const hooks = path.posix.relative(path.posix.dirname(id), id.slice(0, id.indexOf('/src/')) + '/src/i18n/uiText');
  return { messages: [...messages], code: `import { useLocalBuddyText } from ${JSON.stringify(hooks.startsWith('.') ? hooks : './' + hooks)};\n${result}` };
}

export function localizeUi() {
  return {
    name: 'localbuddy-ui-localization',
    enforce: 'pre',
    transform(code, id) {
      if (!uiFile.test(id.replaceAll('\\', '/'))) return;
      const localized = inspectUi(code, id, true);
      if (localized.code) return { code: localized.code, map: null };
    },
  };
}
