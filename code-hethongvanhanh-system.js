/* =========================================================================
   OPS-SYSTEM.JS: PHÂN HỆ HỆ THỐNG VẬN HÀNH (ĐỘC LẬP VỚI INDEX)
   Quản lý 6 mảng vận hành: Kế hoạch SX, Báo cáo sản lượng, Vật liệu/Kiểm kê,
   Chất lượng, Audit, Bảng tin. Dữ liệu lưu riêng tại ops_data.json (/api/ops).
   ========================================================================= */
function openOpsSystemFromHub(activeSubTab = "KẾ HOẠCH SẢN XUẤT") {
  setDataNavVisible(false);
  const opsTabs = [
    "KẾ HOẠCH SẢN XUẤT",
    "BÁO CÁO SẢN LƯỢNG",
    "VẬT LIỆU/KIỂM KÊ",
    "CHẤT LƯỢNG",
    "AUDIT",
    "BẢNG TIN"
  ];
  const tabsHtml = opsTabs.map(t => `
    <button type="button" class="sub-tab-btn ${t === activeSubTab ? "active" : ""}" onclick="openOpsSystemFromHub('${t}')">
      ${t}
    </button>
  `).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">HỆ THỐNG VẬN HÀNH - ${activeSubTab}</div>
        <button type="button" class="btn btn-ok" onclick="renderHubScreen()">← Quay lại</button>
      </div>
      <div class="sub-tabs-bar">${tabsHtml}</div>
      <div class="new-page-card" style="margin-top:8px;">
        <div class="soon-title">Sớm ra mắt</div>
        <div class="soon-desc">tôi sẽ thiết kế sau</div>
      </div>
      ${renderBottomLangSwitcher()}
    </div>
  `;
}

if (window.SR_APP) {
  window.SR_APP.registerModule("opsSystem", { open: openOpsSystemFromHub });
}
