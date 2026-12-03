'use strict';
(() => {
  const modes = {
    creative: {
      titles: ['建立期待', '动作回应', '收束落点'],
      notes: ['开场让人想看', '用细节讲卖点', '完成动作与尾卡'],
      edit: '这一镜可单独改',
      description: '从简单想法出发，Agent 补足叙事与逐镜导演稿。'
    },
    remix: {
      titles: ['保留拍法', '替换商品', '重组镜头'],
      notes: ['节奏、景别、构图', '新商品图作依据', '审阅分秒指令'],
      edit: '拍什么与怎么拍分开',
      description: '借用参考片的镜头结构，商品外观以新商品图为准。'
    }
  };
  document.querySelectorAll('[data-creation-mode]').forEach(button => {
    button.addEventListener('click', () => {
      const mode = modes[button.dataset.creationMode];
      if (!mode) return;
      document.querySelectorAll('[data-creation-mode]').forEach(other => {
        other.setAttribute('aria-pressed', String(other === button));
      });
      mode.titles.forEach((text, index) => {
        document.querySelector(`[data-story-title="${index}"]`).textContent = text;
        document.querySelector(`[data-story-note="${index}"]`).textContent = mode.notes[index];
      });
      document.querySelector('[data-story-edit]').textContent = mode.edit;
      document.getElementById('creation-mode-note').textContent = mode.description;
    });
  });
})();
