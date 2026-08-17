(function () {
  "use strict";

  const listings = window.SUUMO_DATA.listings;
  const byId = new Map(listings.map((item) => [item.id, item]));
  const state = {
    query: "",
    layout: "",
    maxMonthly: null,
    minArea: null,
    sort: "monthly-asc",
    headerSort: null,
    view: "table",
    selected: new Set(readSelection()),
    galleryId: null,
    galleryIndex: 0,
  };

  const els = {
    datasetCount: document.querySelector("#datasetCount"),
    resultCount: document.querySelector("#resultCount"),
    searchInput: document.querySelector("#searchInput"),
    layoutFilter: document.querySelector("#layoutFilter"),
    monthlyFilter: document.querySelector("#monthlyFilter"),
    areaFilter: document.querySelector("#areaFilter"),
    sortSelect: document.querySelector("#sortSelect"),
    resetButton: document.querySelector("#resetButton"),
    emptyResetButton: document.querySelector("#emptyResetButton"),
    tableViewButton: document.querySelector("#tableViewButton"),
    cardViewButton: document.querySelector("#cardViewButton"),
    tableView: document.querySelector("#tableView"),
    cardView: document.querySelector("#cardView"),
    listingRows: document.querySelector("#listingRows"),
    emptyState: document.querySelector("#emptyState"),
    compareTray: document.querySelector("#compareTray"),
    compareItems: document.querySelector("#compareItems"),
    selectedCount: document.querySelector("#selectedCount"),
    clearCompareButton: document.querySelector("#clearCompareButton"),
    openCompareButton: document.querySelector("#openCompareButton"),
    galleryBackdrop: document.querySelector("#galleryBackdrop"),
    galleryTitle: document.querySelector("#galleryTitle"),
    galleryImage: document.querySelector("#galleryImage"),
    galleryCounter: document.querySelector("#galleryCounter"),
    filmstrip: document.querySelector("#filmstrip"),
    detailPrice: document.querySelector("#detailPrice"),
    priceBreakdown: document.querySelector("#priceBreakdown"),
    keyFacts: document.querySelector("#keyFacts"),
    locationBlock: document.querySelector("#locationBlock"),
    pointBlock: document.querySelector("#pointBlock"),
    detailList: document.querySelector("#detailList"),
    openSuumoLink: document.querySelector("#openSuumoLink"),
    modalCompareButton: document.querySelector("#modalCompareButton"),
    closeGalleryButton: document.querySelector("#closeGalleryButton"),
    prevImageButton: document.querySelector("#prevImageButton"),
    nextImageButton: document.querySelector("#nextImageButton"),
    compareBackdrop: document.querySelector("#compareBackdrop"),
    compareTableWrap: document.querySelector("#compareTableWrap"),
    closeCompareButton: document.querySelector("#closeCompareButton"),
    toast: document.querySelector("#toast"),
  };

  function escapeHTML(value) {
    return String(value ?? "-")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function currency(value) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return "-";
    return new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 }).format(value);
  }

  function number(value, digits = 0) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return "-";
    return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: digits }).format(value);
  }

  function minWalk(item) {
    const minutes = item.access
      .map((line) => line.match(/歩(\d+)分/))
      .filter(Boolean)
      .map((match) => Number(match[1]));
    return minutes.length ? Math.min(...minutes) : 999;
  }

  function monthlyUnit(item) {
    return item.area ? Math.round(item.rent / item.area) : null;
  }

  function readSelection() {
    try {
      const stored = JSON.parse(localStorage.getItem("suumo-selected-listings-v1") || "[]");
      return stored.filter((id) => byId.has(id)).slice(0, 4);
    } catch (_) {
      return [];
    }
  }

  function persistSelection() {
    localStorage.setItem("suumo-selected-listings-v1", JSON.stringify([...state.selected]));
  }

  function setupFilters() {
    const layouts = [...new Set(listings.map((item) => item.layout))].sort((a, b) => a.localeCompare(b, "ja"));
    els.layoutFilter.insertAdjacentHTML(
      "beforeend",
      layouts.map((layout) => `<option value="${escapeHTML(layout)}">${escapeHTML(layout)}</option>`).join("")
    );
  }

  function filteredListings() {
    const query = state.query.trim().toLocaleLowerCase("ja");
    const filtered = listings.filter((item) => {
      const searchable = [
        item.name, item.location, item.layout, item.orientation, item.agency,
        item.features, ...item.access,
      ].join(" ").toLocaleLowerCase("ja");
      return (!query || searchable.includes(query))
        && (!state.layout || item.layout === state.layout)
        && (!state.maxMonthly || item.monthlyTotal <= state.maxMonthly)
        && (!state.minArea || item.area >= state.minArea);
    });

    const sort = state.headerSort || parseSelectSort(state.sort);
    filtered.sort((a, b) => {
      let av;
      let bv;
      if (sort.key === "walk") {
        av = minWalk(a); bv = minWalk(b);
      } else if (sort.key === "name") {
        return sort.direction * a.name.localeCompare(b.name, "ja");
      } else {
        av = a[sort.key] ?? 999999999;
        bv = b[sort.key] ?? 999999999;
      }
      return (av - bv) * sort.direction;
    });
    return filtered;
  }

  function parseSelectSort(value) {
    const map = {
      "monthly-asc": { key: "monthlyTotal", direction: 1 },
      "monthly-desc": { key: "monthlyTotal", direction: -1 },
      "initial-asc": { key: "initialCost", direction: 1 },
      "area-desc": { key: "area", direction: -1 },
      "age-asc": { key: "ageYears", direction: 1 },
      "walk-asc": { key: "walk", direction: 1 },
    };
    return map[value];
  }

  function previewMarkup(item, compact = false) {
    const photos = item.images.slice(0, compact ? 1 : 3);
    if (!photos.length) return `<div class="preview-grid">暂无图片</div>`;
    if (compact) {
      return `<button class="card-photo" data-gallery-id="${item.id}" data-image-index="0" type="button">
        <img src="${escapeHTML(photos[0].src)}" alt="${escapeHTML(photos[0].alt)}" loading="lazy">
        <span class="card-photo-count">${item.images.length} 张图片</span>
      </button>`;
    }
    return `<div class="preview-grid">
      ${photos.map((photo, index) => `<button data-gallery-id="${item.id}" data-image-index="${index}" type="button" aria-label="查看 ${escapeHTML(photo.alt)}">
        <img src="${escapeHTML(photo.src)}" alt="${escapeHTML(photo.alt)}" loading="lazy">
        <span class="photo-label">${escapeHTML(photo.alt)}</span>
        ${index === 2 && item.images.length > 3 ? `<span class="more-overlay">+${item.images.length - 3}</span>` : ""}
      </button>`).join("")}
    </div>`;
  }

  function tableRow(item) {
    const selected = state.selected.has(item.id);
    const firstAccess = item.access[0] || "-";
    return `<tr class="${selected ? "selected" : ""}" data-row-id="${item.id}">
      <td class="select-col"><input class="select-checkbox" data-select-id="${item.id}" type="checkbox" ${selected ? "checked" : ""} aria-label="选择 ${escapeHTML(item.name)}"></td>
      <td class="photos-col">${previewMarkup(item)}</td>
      <td class="name-col">
        <button class="property-name-button" data-gallery-id="${item.id}" data-image-index="0" type="button">${escapeHTML(item.name)}</button>
        <div class="property-code">${escapeHTML(item.code)}</div>
      </td>
      <td class="numeric">${currency(item.rent)}</td>
      <td class="numeric">${currency(item.managementFee)}</td>
      <td class="numeric monthly-total">${currency(item.monthlyTotal)}</td>
      <td class="numeric initial-cost-cell" title="${escapeHTML(`${item.initialCostBreakdown}。${item.initialCostNote}`)}"><strong>${currency(item.initialCost)}</strong><small>公开项目估算</small></td>
      <td>${escapeHTML(item.layout)}</td>
      <td class="numeric">${number(item.area, 2)}㎡</td>
      <td class="numeric">${item.ageYears === 0 ? "新建" : `${number(item.ageYears)}年`}</td>
      <td class="numeric">${number(item.unitFloor)}/${number(item.buildingFloors)}</td>
      <td>${escapeHTML(item.orientation)}</td>
      <td class="access-col"><div class="access-text"><strong>${escapeHTML(item.location)}</strong><span>${escapeHTML(firstAccess)}</span></div></td>
      <td class="${/即/.test(item.moveIn) ? "available" : ""}">${escapeHTML(item.moveIn)}</td>
      <td>${escapeHTML(item.agency)}</td>
    </tr>`;
  }

  function cardMarkup(item) {
    const selected = state.selected.has(item.id);
    return `<article class="listing-card" data-row-id="${item.id}">
      ${previewMarkup(item, true)}
      <div class="card-body">
        <div class="card-title-row">
          <h2>${escapeHTML(item.name)}</h2>
          <input class="select-checkbox" data-select-id="${item.id}" type="checkbox" ${selected ? "checked" : ""} aria-label="选择 ${escapeHTML(item.name)}">
        </div>
        <div class="card-price">${currency(item.monthlyTotal)}<small> / 月（含管理费）</small></div>
        <div class="card-initial-cost" title="${escapeHTML(`${item.initialCostBreakdown}。${item.initialCostNote}`)}"><span>初期费用估算</span><strong>${currency(item.initialCost)}</strong></div>
        <div class="card-facts"><span>${escapeHTML(item.layout)}</span><span>${number(item.area, 2)}㎡</span><span>${item.ageYears === 0 ? "新建" : `${number(item.ageYears)}年`}</span><span>${number(item.unitFloor)}/${number(item.buildingFloors)}层</span></div>
        <div class="card-access">${escapeHTML(item.location)}<br>${escapeHTML(item.access[0] || "-")}</div>
      </div>
    </article>`;
  }

  function render() {
    const filtered = filteredListings();
    const imageCount = filtered.reduce((sum, item) => sum + item.images.length, 0);
    els.datasetCount.textContent = `${listings.length} 套房源 · ${listings.reduce((sum, item) => sum + item.images.length, 0)} 张图片`;
    els.resultCount.textContent = `${filtered.length} 套房源 · ${imageCount} 张图片`;
    els.listingRows.innerHTML = filtered.map(tableRow).join("");
    els.cardView.innerHTML = filtered.map(cardMarkup).join("");
    els.emptyState.classList.toggle("hidden", filtered.length !== 0);
    els.tableView.classList.toggle("hidden", state.view !== "table" || filtered.length === 0);
    els.cardView.classList.toggle("hidden", state.view !== "card" || filtered.length === 0);
    els.tableViewButton.classList.toggle("active", state.view === "table");
    els.cardViewButton.classList.toggle("active", state.view === "card");
    els.tableViewButton.setAttribute("aria-pressed", String(state.view === "table"));
    els.cardViewButton.setAttribute("aria-pressed", String(state.view === "card"));
    renderCompareTray();
  }

  function resetFilters() {
    state.query = "";
    state.layout = "";
    state.maxMonthly = null;
    state.minArea = null;
    state.sort = "monthly-asc";
    state.headerSort = null;
    els.searchInput.value = "";
    els.layoutFilter.value = "";
    els.monthlyFilter.value = "";
    els.areaFilter.value = "";
    els.sortSelect.value = "monthly-asc";
    render();
  }

  function toggleSelection(id) {
    if (state.selected.has(id)) {
      state.selected.delete(id);
    } else if (state.selected.size < 4) {
      state.selected.add(id);
    } else {
      showToast("最多同时对比 4 套房源");
      render();
      return;
    }
    persistSelection();
    render();
    if (state.galleryId === id && !els.galleryBackdrop.classList.contains("hidden")) updateModalCompareButton();
  }

  function renderCompareTray() {
    const selected = [...state.selected].map((id) => byId.get(id)).filter(Boolean);
    els.compareTray.classList.toggle("hidden", selected.length === 0);
    els.selectedCount.textContent = selected.length;
    els.compareItems.innerHTML = selected.map((item) => `<div class="compare-chip">
      <img src="${escapeHTML(item.images[0]?.src || "")}" alt="">
      <span>${escapeHTML(item.name)}</span>
      <button data-remove-id="${item.id}" type="button" aria-label="移除 ${escapeHTML(item.name)}">×</button>
    </div>`).join("");
    els.openCompareButton.textContent = `对比所选房源（${selected.length}）`;
  }

  function openGallery(id, index = 0) {
    const item = byId.get(id);
    if (!item || !item.images.length) return;
    state.galleryId = id;
    state.galleryIndex = Math.max(0, Math.min(Number(index), item.images.length - 1));
    els.galleryBackdrop.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    renderGallery();
    els.closeGalleryButton.focus();
  }

  function closeGallery() {
    els.galleryBackdrop.classList.add("hidden");
    if (els.compareBackdrop.classList.contains("hidden")) document.body.style.overflow = "";
  }

  function moveGallery(direction) {
    const item = byId.get(state.galleryId);
    if (!item) return;
    state.galleryIndex = (state.galleryIndex + direction + item.images.length) % item.images.length;
    renderGalleryImage(item);
  }

  function renderGallery() {
    const item = byId.get(state.galleryId);
    if (!item) return;
    els.galleryTitle.textContent = item.name;
    els.detailPrice.textContent = `${currency(item.monthlyTotal)} / 月`;
    els.priceBreakdown.textContent = `月租 ${currency(item.rent)}　｜　管理费 ${currency(item.managementFee)}`;
    els.keyFacts.innerHTML = [
      [item.layout, "户型"],
      [`${number(item.area, 2)}㎡`, "面积"],
      [item.ageYears === 0 ? "新建" : `${number(item.ageYears)}年`, "房龄"],
      [`${number(item.unitFloor)}/${number(item.buildingFloors)}层`, "楼层"],
      [item.orientation, "朝向"],
    ].map(([value, label]) => `<div class="key-fact"><strong>${escapeHTML(value)}</strong><span>${label}</span></div>`).join("");
    els.locationBlock.innerHTML = `<strong>${escapeHTML(item.location)}</strong>${item.access.map((line, i) => `<div class="transit-line"><span class="transit-dot">${i + 1}</span><span>${escapeHTML(line)}</span></div>`).join("")}`;
    els.pointBlock.innerHTML = `<strong>${escapeHTML(item.pointTitle)}</strong>${escapeHTML(item.pointText)}`;
    const details = [
      ["初期费用估算", currency(item.initialCost)], ["估算明细", item.initialCostBreakdown], ["估算说明", item.initialCostNote],
      ["房屋类型", item.buildingType], ["结构", item.structure], ["建成年月", item.builtDate],
      ["间取明细", item.layoutDetail], ["敷金", item.depositText], ["礼金", item.keyMoneyText],
      ["保证金", item.securityDeposit], ["保险", item.insurance], ["停车", item.parking],
      ["可入住", item.moveIn], ["合同期限", item.contractPeriod], ["条件", item.conditions],
      ["中介 / 提供方", item.agency], ["信息更新日", item.updatedDate], ["下次更新日", item.nextUpdateDate],
      ["保证公司", item.guarantorCompany], ["其他初期费用", item.otherInitialCosts], ["其他费用", item.otherCosts],
      ["设备与特点", item.features], ["备注", item.remarks],
    ];
    els.detailList.innerHTML = details.map(([label, value]) => `<dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd>`).join("");
    els.openSuumoLink.href = item.url;
    els.filmstrip.innerHTML = item.images.map((image, index) => `<button class="${index === state.galleryIndex ? "active" : ""}" data-film-index="${index}" type="button" aria-label="查看第 ${index + 1} 张：${escapeHTML(image.alt)}">
      <img src="${escapeHTML(image.src)}" alt="" loading="lazy"><span>${index + 1}. ${escapeHTML(image.alt)}</span>
    </button>`).join("");
    updateModalCompareButton();
    renderGalleryImage(item);
  }

  function renderGalleryImage(item) {
    const image = item.images[state.galleryIndex];
    els.galleryImage.src = image.src;
    els.galleryImage.alt = `${item.name} — ${image.alt}`;
    els.galleryCounter.textContent = `${state.galleryIndex + 1} / ${item.images.length}`;
    [...els.filmstrip.querySelectorAll("button")].forEach((button, index) => button.classList.toggle("active", index === state.galleryIndex));
    const active = els.filmstrip.querySelector("button.active");
    if (active) active.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  function updateModalCompareButton() {
    const selected = state.selected.has(state.galleryId);
    els.modalCompareButton.textContent = selected ? "已加入对比" : "加入对比";
    els.modalCompareButton.setAttribute("aria-pressed", String(selected));
  }

  function openComparison() {
    const selected = [...state.selected].map((id) => byId.get(id)).filter(Boolean);
    if (selected.length < 2) {
      showToast("请至少选择 2 套房源再进行对比");
      return;
    }
    const monthlyBest = Math.min(...selected.map((item) => item.monthlyTotal));
    const initialBest = Math.min(...selected.map((item) => item.initialCost));
    const unitBest = Math.min(...selected.map(monthlyUnit));
    const areaBest = Math.max(...selected.map((item) => item.area));
    const rows = [
      ["月度总支出", (item) => currency(item.monthlyTotal), (item) => item.monthlyTotal === monthlyBest],
      ["初期费用（估算）", (item) => currency(item.initialCost), (item) => item.initialCost === initialBest],
      ["初期费用明细", (item) => item.initialCostBreakdown],
      ["月租", (item) => currency(item.rent)],
      ["管理费", (item) => currency(item.managementFee)],
      ["户型", (item) => item.layout],
      ["面积", (item) => `${number(item.area, 2)}㎡`, (item) => item.area === areaBest],
      ["月租单价", (item) => `${currency(monthlyUnit(item))}/㎡`, (item) => monthlyUnit(item) === unitBest],
      ["敷金 / 礼金", (item) => `${item.depositText} / ${item.keyMoneyText}`],
      ["房龄 / 建成年月", (item) => `${item.ageYears === 0 ? "新建" : `${item.ageYears}年`} / ${item.builtDate}`],
      ["楼层 / 朝向", (item) => `${item.floorText} / ${item.orientation}`],
      ["地址", (item) => item.location],
      ["最近车站", (item) => item.access[0] || "-"],
      ["可入住", (item) => item.moveIn],
      ["条件", (item) => item.conditions],
      ["合同期限", (item) => item.contractPeriod],
      ["中介 / 提供方", (item) => item.agency],
    ];
    els.compareTableWrap.innerHTML = `<table class="comparison-table">
      <thead><tr><th>比较项目</th>${selected.map((item) => `<th><div class="comparison-head"><img src="${escapeHTML(item.images[0]?.src || "")}" alt=""><strong>${escapeHTML(item.name)}</strong></div></th>`).join("")}</tr></thead>
      <tbody>${rows.map(([label, formatter, isBest]) => `<tr><th>${escapeHTML(label)}</th>${selected.map((item) => `<td class="${isBest && isBest(item) ? "best-value" : ""}">${escapeHTML(formatter(item))}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>`;
    els.compareBackdrop.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    els.closeCompareButton.focus();
  }

  function closeComparison() {
    els.compareBackdrop.classList.add("hidden");
    if (els.galleryBackdrop.classList.contains("hidden")) document.body.style.overflow = "";
  }

  let toastTimer;
  function showToast(message) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2200);
  }

  function bindEvents() {
    els.searchInput.addEventListener("input", (event) => { state.query = event.target.value; render(); });
    els.layoutFilter.addEventListener("change", (event) => { state.layout = event.target.value; render(); });
    els.monthlyFilter.addEventListener("change", (event) => { state.maxMonthly = event.target.value ? Number(event.target.value) : null; render(); });
    els.areaFilter.addEventListener("change", (event) => { state.minArea = event.target.value ? Number(event.target.value) : null; render(); });
    els.sortSelect.addEventListener("change", (event) => { state.sort = event.target.value; state.headerSort = null; render(); });
    els.resetButton.addEventListener("click", resetFilters);
    els.emptyResetButton.addEventListener("click", resetFilters);
    els.tableViewButton.addEventListener("click", () => { state.view = "table"; render(); });
    els.cardViewButton.addEventListener("click", () => { state.view = "card"; render(); });
    els.clearCompareButton.addEventListener("click", () => { state.selected.clear(); persistSelection(); render(); });
    els.openCompareButton.addEventListener("click", openComparison);
    els.closeGalleryButton.addEventListener("click", closeGallery);
    els.prevImageButton.addEventListener("click", () => moveGallery(-1));
    els.nextImageButton.addEventListener("click", () => moveGallery(1));
    els.modalCompareButton.addEventListener("click", () => toggleSelection(state.galleryId));
    els.closeCompareButton.addEventListener("click", closeComparison);

    document.addEventListener("click", (event) => {
      const galleryTrigger = event.target.closest("[data-gallery-id]");
      if (galleryTrigger) openGallery(galleryTrigger.dataset.galleryId, galleryTrigger.dataset.imageIndex || 0);
      const removeTrigger = event.target.closest("[data-remove-id]");
      if (removeTrigger) toggleSelection(removeTrigger.dataset.removeId);
      const filmTrigger = event.target.closest("[data-film-index]");
      if (filmTrigger) {
        state.galleryIndex = Number(filmTrigger.dataset.filmIndex);
        renderGalleryImage(byId.get(state.galleryId));
      }
      const sortHeader = event.target.closest("th[data-sort]");
      if (sortHeader) {
        const key = sortHeader.dataset.sort;
        if (state.headerSort?.key === key) state.headerSort.direction *= -1;
        else state.headerSort = { key, direction: key === "area" ? -1 : 1 };
        render();
      }
    });

    document.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-select-id]");
      if (checkbox) toggleSelection(checkbox.dataset.selectId);
    });

    els.galleryBackdrop.addEventListener("click", (event) => { if (event.target === els.galleryBackdrop) closeGallery(); });
    els.compareBackdrop.addEventListener("click", (event) => { if (event.target === els.compareBackdrop) closeComparison(); });
    document.addEventListener("keydown", (event) => {
      if (!els.compareBackdrop.classList.contains("hidden")) {
        if (event.key === "Escape") closeComparison();
        return;
      }
      if (!els.galleryBackdrop.classList.contains("hidden")) {
        if (event.key === "Escape") closeGallery();
        if (event.key === "ArrowLeft") moveGallery(-1);
        if (event.key === "ArrowRight") moveGallery(1);
      }
    });
  }

  setupFilters();
  bindEvents();
  render();
})();
