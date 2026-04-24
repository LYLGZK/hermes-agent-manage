// 简易 YAML 解析器（仅支持 key: value 和列表）
function parseSimpleYaml(content) {
  const result = {};
  let currentKey = null;
  let inList = false;
  let listItems = [];

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // 列表项
    const listMatch = trimmed.match(/^-\\s+(.+)$/);
    if (listMatch && currentKey && inList) {
      let val = listMatch[1].replace(/^['"]|['"]$/g, '');
      // 处理 key=value 格式
      const kvMatch = val.match(/^(\w+)=(.+)$/);
      if (kvMatch) {
        listItems.push({ name: kvMatch[1], value: kvMatch[2] });
      } else {
        listItems.push(val);
      }
      continue;
    }

    // 保存上一个列表
    if (inList && currentKey) {
      result[currentKey] = listItems;
    }

    // key: value
    const kvMatch = trimmed.match(/^(\w[\\w-]*):\\s*(.*)$/);
    if (kvMatch) {
      currentKey = kvMatch[1];
      const val = kvMatch[2].trim();
      if (val === '' || val === '|' || val === '>') {
        inList = true;
        listItems = [];
      } else {
        inList = false;
        result[currentKey] = val.replace(/^['"]|['"]$/g, '');
      }
    }
  }

  // 处理最后一个列表
  if (inList && currentKey) {
    result[currentKey] = listItems;
  }

  return result;
}

module.exports = { parseSimpleYaml };
