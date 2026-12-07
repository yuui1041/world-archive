(function () {

    "use strict";

    // ========================================
    // 01. 화면 요소 및 기본 상태
    // ========================================

    const $ = selector => document.querySelector(selector);

    const content = $("#page-content");

    const breadcrumb = $("#breadcrumb");

    const worldList = $("#world-list");

    const categoryList = $("#category-list");

    const navigation = $("#navigation");

    let archive = null;

    let currentWorld = null;

    let currentRoute = {};

    const viewPreferences = new Map();

    const STATUS_NAMES = {

        draft: "초안",

        review: "검토 중",

        confirmed: "확정",

        hold: "보류",

        discarded: "폐기"
    };

    // ========================================
    // 02. 공통 화면 함수
    // ========================================

    function el(tag, className = "", text = "") {

        const node = document.createElement(tag);

        node.className = className;

        node.textContent = text;

        return node;
    }

    function button(label, action, className = "button") {

        const node = el("button", className, label);

        node.type = "button";

        node.addEventListener("click", action);

        return node;
    }

    function empty(message) {

        return el("div", "empty-state", message);
    }

    function toolbar(...children) {

        const node = el("div", "toolbar");

        node.append(...children);

        return node;
    }

    function panel(title) {

        const node = el("section", "panel");

        node.append(el("h2", "", title));

        return node;
    }

    function safeColor(value) {

        return /^#[0-9a-f]{6}$/i.test(value || "")

            ? value

            : "#c4ae83";
    }

    function safeImage(value) {

        return typeof value === "string" &&

            /^data:image\/(?:png|jpeg|webp|gif);base64,/i
                .test(value)

            ? value

            : "";
    }

    function image(source, className, name = "") {

        const safe = safeImage(source);

        if (!safe) {

            return el(

                "div",

                className + " image-placeholder",

                "◇"
            );
        }

        const node = el("img", className);

        node.src = safe;

        node.alt = name;

        node.loading = "lazy";

        return node;
    }

    function valueText(value) {

        if (

            value === undefined ||

            value === null ||

            value === ""

        ) {

            return "-";
        }

        if (typeof value === "boolean") {

            return value ? "예" : "아니오";
        }

        return String(value);
    }

    function select(options, selected = "") {

        const node = el("select", "select-control");

        options.forEach(item => {

            const option = el("option", "", item.label);

            option.value = item.value;

            node.append(option);
        });

        node.value = selected;

        if (node.selectedIndex < 0) {

            node.selectedIndex = 0;
        }

        return node;
    }

    // ========================================
    // 03. 공개용 데이터 접근
    // ========================================

    function categories() {

        return currentWorld?.categories || [];
    }

    function documents() {

        return currentWorld?.documents || [];
    }

    function relations() {

        return currentWorld?.relations || [];
    }

    function maps() {

        return currentWorld?.maps || [];
    }

    function events() {

        return currentWorld?.timelineEvents || [];
    }

    function getCategory(id) {

        return categories().find(
            item => item.id === id
        );
    }

    function getDocument(id) {

        return documents().find(
            item => item.id === id
        );
    }

    function categoryName(id) {

        return getCategory(id)?.name || "미분류";
    }

    function getCategoryPath(id) {

        const path = [];

        const visited = new Set();

        let current = getCategory(id);

        while (current && !visited.has(current.id)) {

            visited.add(current.id);

            path.unshift(current.name);

            current = getCategory(current.parentId);
        }

        return path;
    }

    // ========================================
    // 04. 주소 및 페이지 이동
    // ========================================

    function createHash(
        page,
        target = "",
        extra = {},
        worldId = currentWorld?.id || ""
    ) {

        const params = new URLSearchParams();

        if (worldId) {

            params.set("world", worldId);
        }

        params.set("page", page);

        if (target) {

            params.set("id", target);
        }

        Object.entries(extra).forEach(([key, value]) => {

            if (value !== undefined && value !== "") {

                params.set(key, String(value));
            }
        });

        return "#" + params.toString();
    }

    function navigate(
        page,
        target = "",
        extra = {},
        worldId = currentWorld?.id || ""
    ) {

        const hash = createHash(
            page,
            target,
            extra,
            worldId
        );

        if (location.hash === hash) {

            renderRoute();

        } else {

            location.hash = hash;
        }

        $("#sidebar").classList.remove("open");

        $("#menu-toggle").setAttribute(
            "aria-expanded",
            "false"
        );
    }

    function documentLink(id) {

        const doc = getDocument(id);

        if (!doc) {

            return el("span", "muted", "연결 문서 없음");
        }

        const link = el(

            "a",

            "document-link",

            doc.title
        );

        link.href = createHash(
            "document",
            id
        );

        return link;
    }

    // ========================================
    // 05. 세계관 목록
    // ========================================

    function renderWorldList() {

        worldList.replaceChildren();

        for (const world of archive.worlds) {

            const node = button(

                "",

                () => navigate(
                    "home",
                    "",
                    {},
                    world.id
                ),

                "nav-item world-button"
            );

            if (world.id === currentWorld?.id) {

                node.classList.add("active");
            }

            if (safeImage(world.symbolImage)) {

                node.append(

                    image(
                        world.symbolImage,
                        "world-symbol",
                        world.name
                    )
                );

            } else {

                node.append(

                    el(
                        "span",
                        "world-symbol",
                        world.symbol || "◇"
                    )
                );
            }

            node.append(

                el("span", "", world.name)
            );

            worldList.append(node);
        }
    }

    // ========================================
    // 06. 일반 탐색 메뉴
    // ========================================

    function renderNavigation() {

        navigation.replaceChildren();

        const items = [

            ["home", "홈"],

            ["documents", "전체 설정 문서"],

            ["relations", "관계도"],

            ["maps", "세계 지도"],

            ["timeline", "역사 연표"]
        ];

        items.forEach(([page, label]) => {

            const node = button(

                label,

                () => navigate(page),

                "nav-item"
            );

            if (currentRoute.page === page) {

                node.classList.add("active");
            }

            navigation.append(node);
        });
    }

    // ========================================
    // 07. 다중 계층 카테고리
    // ========================================

    function renderCategories() {

        categoryList.replaceChildren();

        const visited = new Set();

        function makeTree(parentId, container) {

            const children = categories()

                .filter(category =>

                    (category.parentId || null) === parentId
                )

                .sort((a, b) =>

                    (a.order || 0) - (b.order || 0)
                );

            children.forEach(category => {

                if (visited.has(category.id)) return;

                visited.add(category.id);

                const node = button(

                    (category.icon || "▸") +

                    " " +

                    category.name,

                    () => navigate(
                        "category",
                        category.id
                    ),

                    "nav-item"
                );

                if (

                    currentRoute.page === "category" &&

                    currentRoute.id === category.id

                ) {

                    node.classList.add("active");
                }

                container.append(node);

                const nested = el("div", "category-tree");

                makeTree(category.id, nested);

                if (nested.childElementCount) {

                    container.append(nested);
                }
            });
        }

        makeTree(null, categoryList);
    }

    // ========================================
    // 08. 오른쪽 정보 패널
    // ========================================

    function renderInformation(doc = null) {

        const info = $("#world-information");

        const documentInfo = $("#document-information");

        info.replaceChildren();

        documentInfo.replaceChildren();

        function infoRow(target, label, value) {

            const node = el("div", "info-row");

            node.append(

                el("span", "muted", label),

                el("strong", "", String(value))
            );

            target.append(node);
        }

        infoRow(
            info,
            "세계관",
            currentWorld?.name || "-"
        );

        infoRow(info, "공개 문서", documents().length);

        infoRow(info, "카테고리", categories().length);

        infoRow(info, "관계", relations().length);

        infoRow(info, "지도", maps().length);

        infoRow(info, "연표 사건", events().length);

        if (doc) {

            infoRow(documentInfo, "문서", doc.title);

            infoRow(
                documentInfo,
                "카테고리",
                categoryName(doc.categoryId)
            );

            infoRow(
                documentInfo,
                "상태",
                STATUS_NAMES[doc.status] || "초안"
            );

            documentInfo.append(

                button(

                    "문서 주소 복사",

                    async () => {

                        try {

                            await navigator.clipboard.writeText(
                                location.href
                            );

                            alert("현재 문서 주소를 복사했습니다.");

                        } catch {

                            window.prompt(
                                "아래 주소를 복사해주세요.",
                                location.href
                            );
                        }
                    }
                )
            );

        } else {

            documentInfo.append(

                el(
                    "p",
                    "muted",
                    "문서를 선택하면 정보가 표시됩니다."
                )
            );
        }
    }

        // ========================================
    // 09. 세계관 홈 화면
    // ========================================

    function renderHome() {

        breadcrumb.textContent =
            "WORLD ARCHIVE / " + currentWorld.name;

        const hero = el("section", "world-hero");

        const cover = safeImage(
            currentWorld.coverImage
        );

        if (cover) {

            hero.append(

                image(
                    cover,
                    "hero-image",
                    currentWorld.name
                ),

                el("div", "hero-shade")
            );
        }

        const intro = el("div", "hero-content");

        intro.append(

            el("p", "muted", currentWorld.subtitle || ""),

            el("h1", "", currentWorld.name),

            el(
                "p",
                "",
                [currentWorld.type, currentWorld.genre]
                    .filter(Boolean)
                    .join(" · ")
            )
        );

        hero.append(intro);

        content.append(hero);

        if (currentWorld.description) {

            const description = panel("세계관 소개");

            description.append(

                el(
                    "div",
                    "pre-wrap",
                    currentWorld.description
                )
            );

            content.append(description);
        }

        content.append(

            el("h2", "", "세계관 탐색")
        );

        const grid = el("div", "document-grid");

        categories()

            .filter(category => !category.parentId)

            .sort((a, b) =>
                (a.order || 0) - (b.order || 0)
            )

            .forEach(category => {

                const card = button(

                    "",

                    () => navigate(
                        "category",
                        category.id
                    ),

                    "document-card"
                );

                const box = el("div", "card-content");

                const icon = el(

                    "div",

                    "",

                    category.icon || "◇"
                );

                icon.style.fontSize = "28px";

                icon.style.color = safeColor(
                    category.color
                );

                box.append(

                    icon,

                    el("strong", "", category.name),

                    el(

                        "span",

                        "muted",

                        "문서 " +

                        documents().filter(
                            doc => doc.categoryId === category.id
                        ).length +

                        "개"
                    )
                );

                card.append(box);

                grid.append(card);
            });

        content.append(grid);

        const recent = documents().slice(0, 8);

        if (recent.length) {

            content.append(

                el("h2", "", "공개 설정 문서")
            );

            renderDocumentBrowser(

                content,

                recent,

                [],

                "card",

                "home"
            );
        }
    }

    // ========================================
    // 10. 카드형 문서 열람
    // ========================================

    function renderCards(container, items) {

        const grid = el("div", "document-grid");

        items.forEach(doc => {

            const card = button(

                "",

                () => navigate(
                    "document",
                    doc.id
                ),

                "document-card"
            );

            card.append(

                image(
                    doc.image,
                    "card-image",
                    doc.title
                )
            );

            const body = el("div", "card-content");

            body.append(

                el(
                    "strong",
                    "card-title",
                    doc.title
                ),

                el(
                    "span",
                    "muted",
                    categoryName(doc.categoryId)
                ),

                el(
                    "span",
                    "status-badge",
                    STATUS_NAMES[doc.status] || "초안"
                ),

                el(
                    "div",
                    "muted",
                    (doc.summary || "").slice(0, 120)
                )
            );

            card.append(body);

            grid.append(card);
        });

        container.append(grid);
    }

    // ========================================
    // 11. 목록형 문서 열람
    // ========================================

    function renderList(container, items) {

        const list = el("div", "document-list");

        items.forEach(doc => {

            const row = button(

                "",

                () => navigate(
                    "document",
                    doc.id
                ),

                "document-row"
            );

            const body = el("div", "row-content");

            body.append(

                el("strong", "", doc.title),

                el(

                    "div",

                    "muted",

                    categoryName(doc.categoryId) +

                    " · " +

                    (doc.summary || "").slice(0, 100)
                )
            );

            row.append(

                image(
                    doc.image,
                    "row-image",
                    doc.title
                ),

                body,

                el(

                    "span",

                    "status-badge",

                    STATUS_NAMES[doc.status] || "초안"
                )
            );

            list.append(row);
        });

        container.append(list);
    }

    // ========================================
    // 12. 표형 문서 열람
    // ========================================

    function renderTable(container, items, fields) {

        const wrapper = el("div", "table-wrapper");

        const table = el("table", "document-table");

        const head = el("thead");

        const header = el("tr");

        [

            "문서명",

            "카테고리",

            "상태",

            ...fields.map(field => field.name)

        ].forEach(label => {

            header.append(el("th", "", label));
        });

        head.append(header);

        const body = el("tbody");

        items.forEach(doc => {

            const row = el("tr");

            const title = el("td");

            title.append(documentLink(doc.id));

            row.append(

                title,

                el(
                    "td",
                    "",
                    categoryName(doc.categoryId)
                ),

                el(
                    "td",
                    "",
                    STATUS_NAMES[doc.status] || "초안"
                )
            );

            fields.forEach(field => {

                row.append(

                    el(

                        "td",

                        "pre-wrap",

                        valueText(
                            doc.properties?.[field.id]
                        )
                    )
                );
            });

            body.append(row);
        });

        table.append(head, body);

        wrapper.append(table);

        container.append(wrapper);
    }

    // ========================================
    // 13. 열람 방식 전환
    // ========================================

    function matchesSearch(doc, search) {

        const keyword = search.trim().toLowerCase();

        const text = [

            doc.title,

            doc.summary,

            doc.body,

            categoryName(doc.categoryId),

            ...Object.values(doc.properties || {})

        ].join(" ").toLowerCase();

        return text.includes(keyword);
    }

    function renderDocumentBrowser(
        target,
        items,
        fields = [],
        defaultView = "card",
        preference = "all",
        initialSearch = ""
    ) {

        const wrapper = el("section");

        const controls = el("div", "toolbar");

        const search = el("input", "select-control");

        search.type = "search";

        search.placeholder = "현재 목록 검색";

        search.setAttribute(
            "aria-label",
            "현재 목록 검색"
        );

        search.value = initialSearch;

        const viewKey =
            currentWorld.id + ":" + preference;

        let view =
            viewPreferences.get(viewKey) ||

            defaultView;

        const results = el("div");

        const count = el("p", "muted");

        const buttons = new Map();

        [

            ["card", "카드형"],

            ["list", "목록형"],

            ["table", "표형"]

        ].forEach(([value, label]) => {

            const node = button(label, () => {

                view = value;

                viewPreferences.set(viewKey, value);

                render();
            });

            controls.append(node);

            buttons.set(value, node);
        });

        controls.append(search);

        function render() {

            results.replaceChildren();

            buttons.forEach((node, key) => {

                node.classList.toggle(
                    "selected",
                    key === view
                );

                node.setAttribute(
                    "aria-pressed",
                    String(key === view)
                );
            });

            const visible = items.filter(doc =>

                matchesSearch(
                    doc,
                    search.value
                )
            );

            count.textContent =

                "문서 " +

                visible.length +

                "개 / 전체 " +

                items.length +

                "개";

            if (!visible.length) {

                results.append(

                    empty("표시할 공개 문서가 없습니다.")
                );

                return;
            }

            if (view === "list") {

                renderList(results, visible);

            } else if (view === "table") {

                renderTable(
                    results,
                    visible,
                    fields
                );

            } else {

                renderCards(results, visible);
            }
        }

        search.addEventListener("input", render);

        wrapper.append(

            controls,

            count,

            results
        );

        target.append(wrapper);

        render();
    }

    // ========================================
    // 14. 카테고리 화면
    // ========================================

    function renderCategory(categoryId) {

        const category = getCategory(categoryId);

        if (!category) {

            content.append(

                empty("공개되지 않았거나 존재하지 않는 카테고리입니다.")
            );

            return;
        }

        breadcrumb.textContent = [

            currentWorld.name,

            ...getCategoryPath(categoryId)

        ].join(" / ");

        content.append(

            el("h1", "", category.name)
        );

        const children = categories()

            .filter(item =>
                item.parentId === categoryId
            )

            .sort((a, b) =>
                (a.order || 0) - (b.order || 0)
            );

        if (children.length) {

            const section = panel("하위 카테고리");

            section.append(

                toolbar(

                    ...children.map(child =>

                        button(

                            (child.icon || "▸") +

                            " " +

                            child.name,

                            () => navigate(
                                "category",
                                child.id
                            )
                        )
                    )
                )
            );

            content.append(section);
        }

        renderDocumentBrowser(

            content,

            documents().filter(doc =>

                doc.categoryId === categoryId
            ),

            category.profileFields || [],

            category.defaultView || "card",

            categoryId
        );
    }

    // ========================================
    // 15. 전체 문서 및 검색 결과
    // ========================================

    function renderAllDocuments(search = "") {

        breadcrumb.textContent =

            currentWorld.name + " / 전체 설정 문서";

        content.append(

            el(

                "h1",

                "",

                search
                    ? "설정 문서 검색 결과"
                    : "전체 설정 문서"
            )
        );

        renderDocumentBrowser(

            content,

            documents(),

            [],

            "list",

            "all",

            search
        );
    }

    // ========================================
    // 16. 설정 문서 상세 화면
    // ========================================

    function renderDocument(documentId) {

        const doc = getDocument(documentId);

        if (!doc) {

            content.append(

                empty("공개되지 않았거나 삭제된 문서입니다.")
            );

            return;
        }

        const category = getCategory(doc.categoryId);

        breadcrumb.textContent = [

            currentWorld.name,

            ...getCategoryPath(doc.categoryId),

            doc.title

        ].join(" / ");

        content.append(

            toolbar(

                button(

                    "← 카테고리",

                    () => navigate(
                        "category",
                        doc.categoryId
                    )
                ),

                button(

                    "문서 주소 복사",

                    async () => {

                        try {

                            await navigator.clipboard.writeText(
                                location.href
                            );

                            alert("문서 주소를 복사했습니다.");

                        } catch {

                            window.prompt(
                                "문서 주소",
                                location.href
                            );
                        }
                    }
                )
            ),

            el("h1", "", doc.title),

            el(

                "span",

                "status-badge",

                STATUS_NAMES[doc.status] || "초안"
            ),

            el("p", "pre-wrap", doc.summary || "")
        );

        // 사용자 지정 프로필 열람

        const profile = el("div", "document-profile");

        const hasImage = Boolean(safeImage(doc.image));

        if (hasImage) {

            profile.append(

                image(

                    doc.image,

                    "profile-image",

                    doc.title
                )
            );

        } else {

            profile.style.gridTemplateColumns =
                "minmax(0, 1fr)";
        }

        const fieldsPanel = el("div", "profile-fields");

        const sections = new Map();

        (category?.profileFields || []).forEach(field => {

            const sectionName = field.section || "기본 정보";

            if (!sections.has(sectionName)) {

                sections.set(sectionName, []);
            }

            sections.get(sectionName).push(field);
        });

        sections.forEach((fields, name) => {

            const section = el(
                "section",
                "profile-section"
            );

            section.append(

                el("h3", "", name)
            );

            fields.forEach(field => {

                const property = el(
                    "div",
                    "profile-property"
                );

                property.append(

                    el("span", "muted", field.name),

                    el(

                        "span",

                        "pre-wrap",

                        valueText(
                            doc.properties?.[field.id]
                        )
                    )
                );

                section.append(property);
            });

            fieldsPanel.append(section);
        });

        if (sections.size || hasImage) {

            profile.append(fieldsPanel);

            content.append(profile);
        }

        // 상세 본문

        if (doc.body) {

            const body = panel("상세 설정");

            body.append(

                el("div", "pre-wrap", doc.body)
            );

            content.append(body);
        }

        // 연결된 문서

        const related = relations().filter(relation =>

            relation.sourceId === doc.id ||

            relation.targetId === doc.id
        );

        if (related.length) {

            const section = panel("연결된 설정 문서");

            related.forEach(relation => {

                section.append(

                    relationItem(relation, doc.id)
                );
            });

            section.append(

                button(

                    "문서 관계도 보기",

                    () => navigate(
                        "relations",
                        "",
                        { focus: doc.id }
                    )
                )
            );

            content.append(section);
        }

        renderInformation(doc);
    }

        // ========================================
    // 17. 문서 관계 열람
    // ========================================

    function relationItem(relation, focusId = "") {

        const item = el("article", "relation-item");

        const fromSource =
            relation.sourceId === focusId;

        const otherId = fromSource

            ? relation.targetId

            : relation.sourceId;

        const label = el(

            "span",

            "status-badge",

            focusId

                ? fromSource
                    ? relation.name
                    : relation.reverseName

                : relation.name +
                    " / " +
                    relation.reverseName
        );

        label.style.color = safeColor(relation.color);

        const line = toolbar(label);

        if (focusId) {

            line.append(documentLink(otherId));

        } else {

            line.append(

                documentLink(relation.sourceId),

                el(

                    "span",

                    "muted",

                    relation.direction === "directed"

                        ? "→"

                        : "↔"
                ),

                documentLink(relation.targetId)
            );
        }

        line.append(

            el(

                "span",

                "status-badge",

                relation.status === "ended"

                    ? "과거 관계"

                    : "현재 관계"
            )
        );

        item.append(

            line,

            el(

                "div",

                "muted",

                "시작: " +

                (relation.startAt || "미지정") +

                " · 종료: " +

                (

                    relation.status === "ended"

                        ? relation.endAt || "미지정"

                        : "진행 중"
                )
            )
        );

        if (relation.description) {

            item.append(

                el(

                    "p",

                    "pre-wrap",

                    relation.description
                )
            );
        }

        return item;
    }

    // ========================================
    // 18. SVG 관계도
    // ========================================

    function svgNode(tag, attributes = {}) {

        const node = document.createElementNS(

            "http://www.w3.org/2000/svg",

            tag
        );

        Object.entries(attributes).forEach(
            ([key, value]) => {

                node.setAttribute(
                    key,
                    String(value)
                );
            }
        );

        return node;
    }

    function svgText(
        parent,
        value,
        x,
        y,
        extra = {}
    ) {

        const text = svgNode("text", {

            x,
            y,

            "text-anchor": "middle",

            ...extra
        });

        text.textContent = value;

        parent.append(text);
    }

    function shorten(value, length = 11) {

        const text = Array.from(
            String(value || "")
        );

        return text.length > length

            ? text.slice(0, length).join("") + "…"

            : text.join("");
    }

    function drawGraph(
        stage,
        edges,
        focusId,
        zoom
    ) {

        stage.replaceChildren();

        const ids = new Set();

        edges.forEach(relation => {

            ids.add(relation.sourceId);

            ids.add(relation.targetId);
        });

        if (focusId && getDocument(focusId)) {

            ids.add(focusId);
        }

        if (!ids.size) {

            stage.append(
                empty("표시할 공개 관계가 없습니다.")
            );

            return;
        }

        const others = Array.from(ids).filter(
            id => id !== focusId
        );

        const radius = Math.max(
            220,
            others.length * 32
        );

        const width = radius * 2 + 240;

        const height = radius * 2 + 180;

        const positions = new Map();

        const centerX = width / 2;

        const centerY = height / 2;

        if (focusId) {

            positions.set(focusId, {

                x: centerX,

                y: centerY
            });
        }

        others.forEach((id, index) => {

            const angle =

                Math.PI * 2 * index /

                Math.max(others.length, 1) -

                Math.PI / 2;

            positions.set(id, {

                x:
                    centerX +
                    Math.cos(angle) * radius,

                y:
                    centerY +
                    Math.sin(angle) * radius
            });
        });

        const svg = svgNode("svg", {

            viewBox: `0 0 ${width} ${height}`,

            width: width * zoom,

            height: height * zoom,

            "aria-label": "공개 설정 문서 관계도"
        });

        const defs = svgNode("defs");

        svg.append(defs);

        // 연결선 출력

        const groups = new Map();

        edges.forEach(relation => {

            const key = JSON.stringify(

                [
                    relation.sourceId,

                    relation.targetId

                ].sort()
            );

            if (!groups.has(key)) {

                groups.set(key, []);
            }

            groups.get(key).push(relation);
        });

        edges.forEach((relation, index) => {

            const start = positions.get(
                relation.sourceId
            );

            const end = positions.get(
                relation.targetId
            );

            if (!start || !end) return;

            const dx = end.x - start.x;

            const dy = end.y - start.y;

            const distance = Math.hypot(dx, dy);

            if (!distance) return;

            const ux = dx / distance;

            const uy = dy / distance;

            const inset = 1 / Math.max(

                Math.abs(ux) / 72,

                Math.abs(uy) / 29
            );

            const x1 = start.x + ux * inset;

            const y1 = start.y + uy * inset;

            const x2 = end.x - ux * (inset + 4);

            const y2 = end.y - uy * (inset + 4);

            const stroke = safeColor(relation.color);

            const key = JSON.stringify(

                [
                    relation.sourceId,

                    relation.targetId

                ].sort()
            );

            const siblings = groups.get(key);

            const rank = siblings.indexOf(relation);

            const direction =

                relation.sourceId ===

                [
                    relation.sourceId,

                    relation.targetId

                ].sort()[0]

                    ? 1

                    : -1;

            const offset =

                (rank - (siblings.length - 1) / 2) *

                65 *

                direction;

            const cx = (x1 + x2) / 2 - uy * offset;

            const cy = (y1 + y2) / 2 + ux * offset;

            const path = svgNode("path", {

                d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,

                fill: "none",

                stroke,

                "stroke-width": 2,

                "stroke-dasharray":

                    relation.status === "ended"

                        ? "7 6"

                        : "none"
            });

            if (relation.direction === "directed") {

                const markerId = "arrow-" + index;

                const marker = svgNode("marker", {

                    id: markerId,

                    markerWidth: 7,

                    markerHeight: 7,

                    refX: 6,

                    refY: 3.5,

                    orient: "auto"
                });

                marker.append(

                    svgNode("path", {

                        d: "M0 0 L7 3.5 L0 7 Z",

                        fill: stroke
                    })
                );

                defs.append(marker);

                path.setAttribute(

                    "marker-end",

                    `url(#${markerId})`
                );
            }

            const tooltip = svgNode("title");

            tooltip.textContent =

                relation.name +

                " / " +

                relation.reverseName;

            path.append(tooltip);

            svg.append(path);

            const labelX =

                x1 * 0.25 + cx * 0.5 + x2 * 0.25;

            const labelY =

                y1 * 0.25 + cy * 0.5 + y2 * 0.25;

            const label = shorten(relation.name, 12);

            const labelWidth = Math.max(
                60,
                Array.from(label).length * 13 + 16
            );

            svg.append(

                svgNode("rect", {

                    x: labelX - labelWidth / 2,

                    y: labelY - 11,

                    width: labelWidth,

                    height: 22,

                    fill: "#252931",

                    rx: 4
                })
            );

            svgText(

                svg,

                label,

                labelX,

                labelY + 4,

                {
                    fill: stroke,

                    "font-size": 12
                }
            );
        });

        // 문서 노드 출력

        ids.forEach(id => {

            const doc = getDocument(id);

            const point = positions.get(id);

            if (!doc || !point) return;

            const node = svgNode("g", {

                class: "graph-node",

                tabindex: 0,

                role: "button",

                "aria-label": doc.title
            });

            node.append(

                svgNode("rect", {

                    x: point.x - 72,

                    y: point.y - 29,

                    width: 144,

                    height: 58,

                    rx: 8,

                    fill: "#262b33",

                    stroke: safeColor(
                        getCategory(doc.categoryId)?.color
                    ),

                    "stroke-width":

                        id === focusId

                            ? 3

                            : 1.5
                })
            );

            svgText(

                node,

                shorten(doc.title),

                point.x,

                point.y - 3,

                {
                    fill: "#e4e6e9",

                    "font-size": 14,

                    "font-weight": 600
                }
            );

            svgText(

                node,

                shorten(
                    categoryName(doc.categoryId)
                ),

                point.x,

                point.y + 17,

                {
                    fill: "#9299a5",

                    "font-size": 11
                }
            );

            node.addEventListener("click", () => {

                navigate("document", id);
            });

            node.addEventListener("keydown", event => {

                if (

                    event.key === "Enter" ||

                    event.key === " "

                ) {

                    event.preventDefault();

                    navigate("document", id);
                }
            });

            svg.append(node);
        });

        stage.append(svg);
    }

    // ========================================
    // 19. 세계관 관계도 화면
    // ========================================

    function renderRelations(focusId = "") {

        breadcrumb.textContent =
            currentWorld.name + " / 관계도";

        content.append(el("h1", "", "세계관 관계도"));

        const focus = select(

            [

                { value: "", label: "세계관 전체" },

                ...documents().map(doc => ({

                    value: doc.id,

                    label: doc.title
                }))
            ],

            focusId
        );

        const status = select(

            [

                { value: "all", label: "모든 관계" },

                { value: "active", label: "현재 관계" },

                { value: "ended", label: "과거 관계" }
            ],

            "all"
        );

        const relationNames = Array.from(

            new Set(relations().map(item => item.name))
        );

        const type = select(

            [

                { value: "all", label: "모든 관계 유형" },

                ...relationNames.map(name => ({

                    value: name,

                    label: name
                }))
            ],

            "all"
        );

        const zoom = select(

            [0.5, 0.75, 1, 1.25, 1.5, 2].map(value => ({

                value: String(value),

                label: Math.round(value * 100) + "%"
            })),

            "1"
        );

        const stage = el("div", "graph-stage");

        const list = panel("연결된 관계");

        content.append(

            toolbar(focus, status, type, zoom),

            el(

                "p",

                "muted",

                "실선: 현재 관계 / 점선: 과거 관계 / 노드 클릭: 문서 열기"
            ),

            stage,

            list
        );

        function render() {

            const edges = relations().filter(relation =>

                (

                    !focus.value ||

                    relation.sourceId === focus.value ||

                    relation.targetId === focus.value
                ) &&

                (

                    status.value === "all" ||

                    relation.status === status.value
                ) &&

                (

                    type.value === "all" ||

                    relation.name === type.value
                )
            );

            drawGraph(

                stage,

                edges,

                focus.value,

                Number(zoom.value)
            );

            list.replaceChildren(

                el(

                    "h2",

                    "",

                    "연결된 관계 " + edges.length + "개"
                )
            );

            edges.forEach(relation => {

                list.append(

                    relationItem(
                        relation,
                        focus.value
                    )
                );
            });
        }

        [focus, status, type, zoom].forEach(control => {

            control.addEventListener("change", render);
        });

        render();
    }

    // ========================================
    // 20. 세계 지도 열람
    // ========================================

    function renderMaps(mapId = "") {

        breadcrumb.textContent =
            currentWorld.name + " / 세계 지도";

        content.append(el("h1", "", "세계 지도"));

        if (!maps().length) {

            content.append(
                empty("공개된 세계 지도가 없습니다.")
            );

            return;
        }

        const map = maps().find(
            item => item.id === mapId
        ) || maps()[0];

        const mapSelect = select(

            maps().map(item => ({

                value: item.id,

                label: item.name
            })),

            map.id
        );

        mapSelect.addEventListener("change", () => {

            navigate("maps", mapSelect.value);
        });

        let zoom = 1;

        const zoomText = el(
            "span",
            "muted",
            "100%"
        );

        const description = el(

            "p",

            "pre-wrap",

            map.description || ""
        );

        const viewport = el("div", "map-viewport");

        const surface = el("div", "map-surface");

        const mapImage = image(
            map.image,
            "map-image",
            map.name
        );

        mapImage.draggable = false;

        surface.append(mapImage);

        viewport.append(surface);

        function applyZoom() {

            surface.style.width =

                Math.max(
                    viewport.clientWidth - 24,
                    180
                ) * zoom + "px";

            zoomText.textContent =
                Math.round(zoom * 100) + "%";
        }

        content.append(

            toolbar(

                mapSelect,

                button("− 축소", () => {

                    zoom = Math.max(0.5, zoom - 0.25);

                    applyZoom();
                }),

                zoomText,

                button("+ 확대", () => {

                    zoom = Math.min(4, zoom + 0.25);

                    applyZoom();
                }),

                button("초기화", () => {

                    zoom = 1;

                    applyZoom();
                })
            ),

            description
        );

        const parent = maps().find(
            item => item.id === map.parentId
        );

        if (parent) {

            content.append(

                button(

                    "← " + parent.name,

                    () => navigate("maps", parent.id)
                )
            );
        }

        const children = maps().filter(
            item => item.parentId === map.id
        );

        if (children.length) {

            content.append(

                toolbar(

                    ...children.map(child =>

                        button(

                            child.name,

                            () => navigate(
                                "maps",
                                child.id
                            )
                        )
                    )
                )
            );
        }

        content.append(viewport);

        applyZoom();

        const detail = panel("지도 마커 정보");

        function showMarker(marker) {

            detail.replaceChildren(

                el("h2", "", marker.name),

                el(
                    "p",
                    "pre-wrap",
                    marker.description || "설명 없음"
                )
            );

            if (marker.documentId) {

                detail.append(

                    documentLink(marker.documentId)
                );
            }

            if (marker.childMapId) {

                const child = maps().find(

                    item => item.id === marker.childMapId
                );

                if (child) {

                    detail.append(

                        toolbar(

                            button(

                                child.name + " 지도 열기",

                                () => navigate(
                                    "maps",
                                    child.id
                                )
                            )
                        )
                    );
                }
            }
        }

        const markers = map.markers || [];

        const markerList = panel("공개 마커");

        markers.forEach(marker => {

            const pin = button(

                marker.symbol || "◆",

                () => showMarker(marker),

                "map-marker"
            );

            pin.style.left = marker.x + "%";

            pin.style.top = marker.y + "%";

            pin.style.color = safeColor(marker.color);

            pin.setAttribute(
                "aria-label",
                marker.name
            );

            pin.append(

                el(
                    "span",
                    "map-marker-label",
                    marker.name
                )
            );

            surface.append(pin);

            markerList.append(

                toolbar(

                    button(

                        (marker.symbol || "◆") +

                        " " +

                        marker.name,

                        () => showMarker(marker)
                    )
                )
            );
        });

        detail.append(

            el(

                "p",

                "muted",

                "지도 마커를 선택하면 정보를 확인할 수 있습니다."
            )
        );

        // 지도 드래그 이동

        let drag = null;

        mapImage.addEventListener("pointerdown", event => {

            if (event.button !== 0) return;

            drag = {

                x: event.clientX,

                y: event.clientY,

                left: viewport.scrollLeft,

                top: viewport.scrollTop
            };

            mapImage.setPointerCapture(event.pointerId);
        });

        mapImage.addEventListener("pointermove", event => {

            if (!drag) return;

            viewport.scrollLeft =

                drag.left - (event.clientX - drag.x);

            viewport.scrollTop =

                drag.top - (event.clientY - drag.y);
        });

        [

            "pointerup",

            "pointercancel",

            "lostpointercapture"

        ].forEach(name => {

            mapImage.addEventListener(name, () => {

                drag = null;
            });
        });

        content.append(detail, markerList);
    }

    // ========================================
    // 21. 역사 연표 열람
    // ========================================

    function renderTimeline() {

        breadcrumb.textContent =

            currentWorld.name + " / 역사 연표";

        content.append(el("h1", "", "역사 연표"));

        const eras = Array.from(

            new Set(events().map(item => item.era))
        );

        const era = select(

            [

                { value: "", label: "모든 시대" },

                ...eras.map(name => ({

                    value: name,

                    label: name
                }))
            ],

            ""
        );

        const type = select(

            [

                { value: "", label: "모든 시간 유형" },

                { value: "calendar", label: "현실 달력" },

                { value: "era", label: "고유 연호" },

                { value: "relative", label: "상대적 시간" }
            ],

            ""
        );

        const direction = select(

            [

                { value: "asc", label: "시간순" },

                { value: "desc", label: "역순" }
            ],

            "asc"
        );

        const search = el("input", "select-control");

        search.type = "search";

        search.placeholder = "역사적 사건 검색";

        const timeline = el("div", "timeline");

        content.append(

            toolbar(era, type, direction, search),

            timeline
        );

        function render() {

            timeline.replaceChildren();

            const items = events()

                .filter(event =>

                    (!era.value || event.era === era.value) &&

                    (!type.value || event.timeType === type.value) &&

                    [

                        event.title,

                        event.description,

                        event.startAt,

                        event.endAt,

                        event.era

                    ].join(" ").toLowerCase().includes(

                        search.value.trim().toLowerCase()
                    )
                )

                .sort((a, b) =>

                    direction.value === "asc"

                        ? a.order - b.order

                        : b.order - a.order
                );

            if (!items.length) {

                timeline.append(

                    empty("공개된 역사적 사건이 없습니다.")
                );

                return;
            }

            let previousEra = null;

            items.forEach(event => {

                if (event.era !== previousEra) {

                    const heading = el(

                        "h2",

                        "",

                        event.era || "시대 미분류"
                    );

                    heading.style.color = safeColor(
                        currentWorld.color
                    );

                    timeline.append(heading);

                    previousEra = event.era;
                }

                const item = el(
                    "article",
                    "timeline-event"
                );

                const color = safeColor(
                    event.color
                );

                item.style.setProperty(
                    "--event-color",
                    color
                );

                const date = el(

                    "strong",

                    "",

                    event.startAt +

                    (
                        event.endAt

                            ? " ~ " + event.endAt

                            : ""
                    )
                );

                date.style.color = color;

                item.append(

                    date,

                    el("h3", "", event.title),

                    el(
                        "p",
                        "pre-wrap",
                        event.description || ""
                    )
                );

                if (event.documentIds?.length) {

                    item.append(

                        toolbar(

                            ...event.documentIds

                                .filter(id => getDocument(id))

                                .map(id => documentLink(id))
                        )
                    );
                }

                timeline.append(item);
            });
        }

        [era, type, direction].forEach(control => {

            control.addEventListener("change", render);
        });

        search.addEventListener("input", render);

        render();
    }

        // ========================================
    // 22. 페이지 출력
    // ========================================

    function renderRoute() {

        if (!archive) return;

        const params = new URLSearchParams(

            location.hash.slice(1)
        );

        currentRoute = {

            world: params.get("world") || "",

            page: params.get("page") || "home",

            id: params.get("id") || "",

            q: params.get("q") || "",

            focus: params.get("focus") || ""
        };

        content.replaceChildren();

        currentWorld = currentRoute.world

            ? archive.worlds.find(
                world => world.id === currentRoute.world
            )

            : archive.worlds[0];

        if (!archive.worlds.length) {

            worldList.replaceChildren();

            navigation.replaceChildren();

            categoryList.replaceChildren();

            renderInformation();

            breadcrumb.textContent = "WORLD ARCHIVE";

            content.append(

                empty("현재 공개된 세계관이 없습니다.")
            );

            return;
        }

        if (!currentWorld) {

            renderWorldList();

            navigation.replaceChildren();

            categoryList.replaceChildren();

            renderInformation();

            breadcrumb.textContent = "WORLD ARCHIVE";

            content.append(

                empty("공개되지 않았거나 존재하지 않는 세계관입니다.")
            );

            return;
        }

        document.documentElement.style.setProperty(

            "--accent",

            safeColor(currentWorld.color)
        );

        document.title =

            currentWorld.name + " | WORLD ARCHIVE";

        renderWorldList();

        renderNavigation();

        renderCategories();

        renderInformation();

        const searchButton = $("#search-form button");

        searchButton.disabled = false;

        $("#search-input").value = currentRoute.q || "";

        switch (currentRoute.page) {

            case "category":

                renderCategory(currentRoute.id);

                break;

            case "document":

                renderDocument(currentRoute.id);

                break;

            case "documents":

                renderAllDocuments(currentRoute.q);

                break;

            case "relations":

                renderRelations(currentRoute.focus);

                break;

            case "maps":

                renderMaps(currentRoute.id);

                break;

            case "timeline":

                renderTimeline();

                break;

            case "home":

                renderHome();

                break;

            default:

                content.append(

                    empty("존재하지 않는 페이지입니다.")
                );

                content.append(

                    button(
                        "홈으로 돌아가기",
                        () => navigate("home")
                    )
                );

                break;
        }

        window.scrollTo(0, 0);
    }

    // ========================================
    // 23. 공개 데이터 검증
    // ========================================

    function validatePublicData(data) {

        if (

            !data ||

            data.format !== "WORLD_ARCHIVE_PUBLIC" ||

            data.version !== 1 ||

            !Array.isArray(data.worlds)

        ) {

            throw new Error(

                "올바른 public-data.json 파일이 아닙니다."
            );
        }

        for (const world of data.worlds) {

            if (

                typeof world.id !== "string" ||

                typeof world.name !== "string"

            ) {

                throw new Error(

                    "세계관 데이터 형식이 올바르지 않습니다."
                );
            }

            for (const key of [

                "categories",

                "documents",

                "relations",

                "maps",

                "timelineEvents"

            ]) {

                if (!Array.isArray(world[key])) {

                    throw new Error(

                        key + " 데이터 형식이 올바르지 않습니다."
                    );
                }
            }
        }

        return data;
    }

    // ========================================
    // 24. 데이터 불러오기
    // ========================================

    async function loadArchive() {

        try {

            const response = await fetch(

                "./public-data.json",

                {
                    cache: "no-store"
                }
            );

            if (!response.ok) {

                throw new Error(

                    "public-data.json 파일을 찾을 수 없습니다."
                );
            }

            const data = await response.json();

            archive = validatePublicData(data);

            const date = new Date(
                archive.publishedAt
            );

            $("#publish-date").textContent =

                Number.isNaN(date.getTime())

                    ? ""

                    : "발행 일시: " +

                        date.toLocaleString("ko-KR");

            renderRoute();

        } catch (error) {

            console.error(error);

            content.replaceChildren(

                el(

                    "h1",

                    "",

                    "공개 자료를 불러올 수 없습니다."
                ),

                empty(

                    error.message +

                    "\n\npublic-data.json 파일이 같은 폴더에 있는지 확인해주세요."
                ),

                button(

                    "다시 불러오기",

                    () => loadArchive()
                )
            );
        }
    }

    // ========================================
    // 25. 검색 및 모바일 메뉴
    // ========================================

    $("#search-form").addEventListener(

        "submit",

        event => {

            event.preventDefault();

            if (!currentWorld) return;

            navigate(

                "documents",

                "",

                {

                    q: $("#search-input").value.trim()
                }
            );
        }
    );

    $("#menu-toggle").addEventListener(

        "click",

        () => {

            const open = $("#sidebar").classList.toggle(

                "open"
            );

            $("#menu-toggle").setAttribute(

                "aria-expanded",

                String(open)
            );
        }
    );

    window.addEventListener(

        "hashchange",

        renderRoute
    );

    // ========================================
    // 26. WORLD ARCHIVE VIEWER 실행
    // ========================================

    loadArchive();

})();