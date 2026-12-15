/* =========================================================================
   INTRO-SX-SUB.JS: PHÂN HỆ GIỚI THIỆU SẢN XUẤT SUB (ĐỘC LẬP VỚI INDEX)
   Sau này bạn có thể thêm sơ đồ nhà xưởng, năng lực thiết bị, quy trình...
   trực tiếp tại file này mà không làm phình index.html.
   ========================================================================= */
function openIntroSxSubPage() {
  setDataNavVisible(false);
  document.getElementById("appMain").innerHTML = `
    <div class="view-container" style="max-width:960px; margin:20px auto; justify-content:center;">
      <div class="new-page-card">
        <div class="new-page-header">
          <div class="new-page-heading">SẢN XUẤT SUB</div>
          <button type="button" class="btn btn-ok" onclick="renderHubScreen()">← Quay lại</button>
        </div>
        <div class="soon-title">Sắp ra mắt</div>
        <div class="soon-desc">tôi sẽ hoàn thiện sau</div>
      </div>
      ${renderBottomLangSwitcher()}
    </div>
  `;
}

if (window.SR_APP) {
  window.SR_APP.registerModule("introSxSub", { open: openIntroSxSubPage });
}
