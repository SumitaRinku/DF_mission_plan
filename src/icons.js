// 24×24 线性图标，全部自绘。键名对应目标的动作或收集品类别。
const ICON={
  // 收集品类别
  电子物品:'<rect x="6" y="6" width="12" height="12"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  资料情报:'<path d="M3 6h7l2 3h9v11H3z"/><path d="M7 13h10M7 16.5h6"/>',
  能源燃料:'<path d="M5 7l3-4h7v3h4v15H5z"/><path d="M9 11l6 6M15 11l-6 6"/>',
  工艺藏品:'<path d="M9 3h6M10 3v4c-3 1.5-5 4-5 7 0 3.5 2 5.5 4 7h6c2-1.5 4-3.5 4-7 0-3-2-5.5-5-7V3"/><path d="M5.5 12h13"/>',
  医疗物品:'<rect x="3" y="7" width="18" height="13"/><path d="M9 7V4h6v3M12 10.5v6M9 13.5h6"/>',
  工具材料:'<path d="M20 6.5a5 5 0 0 1-6.5 6L7 19a2 2 0 0 1-3-3l6.5-6.5a5 5 0 0 1 6-6.5L13.5 6l.8 3.200 3.200.8z"/>',
  家居物品:'<path d="M8 3h8l3 9H5zM12 12v8M8 21h8"/>',
  护甲:'<path d="M7 3v4L4 9v11h16V9l-3-2V3h-3a2 2 0 0 1-4 0z"/><path d="M4 14h16M12 9v11"/>',
  头盔:'<path d="M3 15a9 9 0 0 1 18 0v2h-6l-2-3H3z"/><path d="M5 17v3h5"/>',
  容器:'<path d="M3 9h18v11H3zM5 9l2-5h10l2 5"/><path d="M10 9v4h4V9"/>',
  // 动作
  获取:'<path d="M4 14v6h16v-6"/><path d="M12 16V4M7.5 8.5L12 4l4.5 4.5"/>',
  回溯:'<path d="M3 12h2M7 8v8M10.5 4v16M14 7v10M17.5 10v4M21 12h0"/>',
  放置:'<path d="M4 14v6h16v-6"/><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5"/>',
  调查:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  撤离:'<path d="M13 3H4v18h9"/><path d="M9 12h12M16.5 7.5L21 12l-4.5 4.5"/>',
  击败:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  带出:'<path d="M6 9h12v12H6zM9 9V6a3 3 0 0 1 6 0v3"/><path d="M6 14h12"/>',
  收集:'<path d="M6 9h12v12H6zM9 9V6a3 3 0 0 1 6 0v3"/><path d="M6 14h12"/>',
  搜索:'<path d="M3 11h18v9H3zM4 11l3-7h13l-2 7"/><path d="M10 15h4"/>',
  行动:'<path d="M5 22V3M5 4h14l-4 5 4 5H5"/>',
  标杆:'<path d="M3 18L2 7l6 4 4-7 4 7 6-4-1 11zM3 21h18"/>',
  收益:'<circle cx="12" cy="12" r="9"/><path d="M8.5 7v10M15.5 7v10M8.5 12h7"/>',
  上交:'<path d="M4 15v5h16v-5M4 15h4l2 2h4l2-2h4"/><path d="M12 12V3M8 7l4-4 4 4"/>',
  制造:'<path d="M4 5h11l4 4h-5v3H4z"/><path d="M8 12h4v9H8z"/>',
  治疗:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  技能:'<path d="M13 2L5 14h6l-1 8 9-13h-7z"/>',
  战局:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]||ICON.容器}</svg>`;
