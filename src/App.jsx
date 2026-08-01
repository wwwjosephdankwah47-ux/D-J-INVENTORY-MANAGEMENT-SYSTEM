import React, { useState, useMemo, useEffect, useRef } from "react";
import { db } from "./firebaseClient";
import { doc, setDoc, onSnapshot } from "firebase/firestore";
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  BarChart3,
  Search,
  AlertTriangle,
  CheckCircle2,
  Warehouse as WarehouseIcon,
  Plus,
  Save,
  Truck,
  ChevronLeft,
  Repeat,
  History,
  Inbox,
  AlertOctagon,
  X,
  TrendingDown,
  Tag,
  Printer,
  Pencil,
  Building2,
  Trash2,
  ChevronRight,
  LogIn,
  LogOut,
  UserCog,
  ShoppingCart,
  CalendarCheck,
} from "lucide-react";

const DEFAULT_WAREHOUSES = [
  { id: "w1", name: "Warehouse 1", city: "" },
  { id: "w2", name: "Warehouse 2", city: "" },
  { id: "w3", name: "Warehouse 3", city: "" },
];

const CATEGORIES = ["Beverages", "Packaging", "Hardware", "Produce", "Cleaning"];

function statusOf(qty, reorder) {
  if (qty <= reorder) return "low";
  if (qty <= reorder * 1.5) return "watch";
  return "ok";
}

const statusStyle = {
  low: { bg: "bg-red-50", text: "text-red-700", border: "border-red-200", label: "Low stock" },
  watch: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", label: "Watch" },
  ok: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", label: "In stock" },
};

function MetricCard({ label, value, sub, tone }) {
  return (
    <div className="bg-white rounded-lg border border-stone-200 p-4">
      <p className="text-xs font-medium text-stone-500 tracking-wide">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tone || "text-stone-900"}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-stone-400">{sub}</p>}
    </div>
  );
}

function NavItem({ icon: Icon, label, active, onClick, badge, color }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 px-1.5 text-center transition-all ${
        active ? "bg-white shadow-md" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color || "bg-stone-500"}`}>
        <Icon size={15} className="text-white" strokeWidth={2.3} />
      </div>
      <span className={`text-[10.5px] font-medium leading-tight ${active ? "text-stone-900" : "text-white"}`}>
        {label}
      </span>
      {!!badge && (
        <span className="absolute top-1 right-1 text-[10px] font-semibold bg-red-500 text-white rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1">
          {badge}
        </span>
      )}
    </button>
  );
}

export default function StockManagerApp() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loginName, setLoginName] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [selectedLoginAccountId, setSelectedLoginAccountId] = useState(null);
  const [loginError, setLoginError] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [showNewAccount, setShowNewAccount] = useState(false);
  const [newAccountForm, setNewAccountForm] = useState({ name: "", pin: "", role: "staff" });
  const [accountError, setAccountError] = useState(null);
  const [view, setView] = useState("dashboard");
  const [warehouses, setWarehouses] = useState(DEFAULT_WAREHOUSES);
  const [editingWarehouseId, setEditingWarehouseId] = useState(null);
  const [warehouseId, setWarehouseId] = useState("w1");
  const [products, setProducts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [newSupplierForm, setNewSupplierForm] = useState({ name: "", contact: "" });
  const [catalogForm, setCatalogForm] = useState({ productId: "", supplierCost: "", leadTimeDays: "" });
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [draftCounts, setDraftCounts] = useState({});
  const [selectedPOId, setSelectedPOId] = useState(null);
  const [receivingDraft, setReceivingDraft] = useState({});
  const [invoiceTotal, setInvoiceTotal] = useState("");
  const [poLookupInput, setPoLookupInput] = useState("");
  const [poLookupError, setPoLookupError] = useState(null);
  const [claims, setClaims] = useState([]);
  const [showNewPO, setShowNewPO] = useState(false);
  const [newPOForm, setNewPOForm] = useState({
    supplierId: "",
    expectedDate: "",
    lines: [{ productId: "", qty: "" }],
  });
  const [showIntakeForm, setShowIntakeForm] = useState(false);
  const [intakeForm, setIntakeForm] = useState({
    mode: "new",
    productId: "",
    warehouseId: "w1",
    qty: "",
    costPrice: "",
    sellingPrice: "",
    name: "",
    category: CATEGORIES[0],
    unit: "unit",
    reorderPoint: "40",
    barcode: "",
  });
  const [transfers, setTransfers] = useState([]);
  const [transferForm, setTransferForm] = useState({
    productId: "",
    toWarehouseId: warehouses.find((w) => w.id !== "w1")?.id || "",
    qty: "",
  });
  const [transferMessage, setTransferMessage] = useState(null);

  const [sales, setSales] = useState([]);
  const [saleCart, setSaleCart] = useState([]);
  const [saleForm, setSaleForm] = useState({ productId: "", qty: "" });
  const [scanInput, setScanInput] = useState("");
  const [scanError, setScanError] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);
  const [amountReceived, setAmountReceived] = useState("");
  const scanInputRef = useRef(null);
  const [eodRecords, setEodRecords] = useState([]);
  const [printEodId, setPrintEodId] = useState(null);
  const [printTarget, setPrintTarget] = useState("shrinkage");

  const [dataLoaded, setDataLoaded] = useState(false);
  const [storageError, setStorageError] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const lastSyncedRef = useRef(null);

  function coreState() {
    return { warehouses, products, suppliers, purchaseOrders, sessions, transfers, claims, accounts, sales, eodRecords };
  }

  useEffect(() => {
    const stateDocRef = doc(db, "appState", "main");

    const unsubscribe = onSnapshot(
      stateDocRef,
      (snap) => {
        if (!snap.exists()) {
          setDataLoaded(true);
          return;
        }
        const data = snap.data();
        const core = {
          warehouses: data.warehouses,
          products: data.products,
          suppliers: data.suppliers,
          purchaseOrders: data.purchaseOrders,
          sessions: data.sessions,
          transfers: data.transfers,
          claims: data.claims,
          accounts: data.accounts,
          sales: data.sales,
          eodRecords: data.eodRecords,
        };
        const serialized = JSON.stringify(core);

        // Skip if this update is just our own write echoing back — prevents an infinite save loop.
        if (serialized === lastSyncedRef.current) {
          setDataLoaded(true);
          return;
        }
        lastSyncedRef.current = serialized;

        if (data.warehouses) setWarehouses(data.warehouses);
        if (data.products) setProducts(data.products);
        if (data.suppliers) setSuppliers(data.suppliers);
        if (data.purchaseOrders) setPurchaseOrders(data.purchaseOrders);
        if (data.sessions) setSessions(data.sessions);
        if (data.transfers) setTransfers(data.transfers);
        if (data.claims) setClaims(data.claims);
        if (data.accounts) setAccounts(data.accounts);
        if (data.sales) setSales(data.sales);
        if (data.eodRecords) setEodRecords(data.eodRecords);
        setDataLoaded(true);
      },
      (error) => {
        console.error("Failed to load app state:", error);
        setDataLoaded(true);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!dataLoaded) return;
    const timer = setTimeout(async () => {
      const core = coreState();
      const serialized = JSON.stringify(core);

      // Nothing actually changed since the last save/sync — skip the write.
      if (serialized === lastSyncedRef.current) return;

      try {
        const stateDocRef = doc(db, "appState", "main");
        await setDoc(stateDocRef, { ...core, updatedAt: Date.now() });
        lastSyncedRef.current = serialized;
        setStorageError(null);
      } catch (e) {
        console.error("Failed to save app state:", e);
        setStorageError("Couldn't save your latest change — it may be lost on refresh.");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [dataLoaded, warehouses, products, suppliers, purchaseOrders, sessions, transfers, claims, accounts, sales, eodRecords]);

  function resetAllData() {
    setWarehouses(DEFAULT_WAREHOUSES);
    setProducts([]);
    setSuppliers([]);
    setPurchaseOrders([]);
    setSessions([]);
    setTransfers([]);
    setClaims([]);
    setSales([]);
    setEodRecords([]);
    setSaleCart([]);
  }

  function createFirstAccount() {
    if (!loginName.trim() || !loginPin.trim()) return;
    const account = {
      id: "acc1_" + Date.now(),
      name: loginName.trim(),
      pin: loginPin.trim(),
      role: "manager",
    };
    setAccounts([account]);
    setCurrentUser({ name: account.name, role: account.role, accountId: account.id });
    setLoginName("");
    setLoginPin("");
  }

  function attemptLogin() {
    const account = accounts.find((a) => a.id === selectedLoginAccountId);
    if (!account) {
      setLoginError("Select your name first.");
      return;
    }
    if (account.pin !== loginPin.trim()) {
      setLoginError("Incorrect PIN.");
      return;
    }
    setCurrentUser({ name: account.name, role: account.role, accountId: account.id });
    setLoginPin("");
    setLoginError(null);
    setSelectedLoginAccountId(null);
  }

  function addAccount() {
    const name = newAccountForm.name.trim();
    const pin = newAccountForm.pin.trim();
    if (!name || !pin) {
      setAccountError("Name and PIN are required.");
      return;
    }
    if (accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
      setAccountError("An account with that name already exists.");
      return;
    }
    setAccounts((prev) => [
      ...prev,
      { id: "acc" + prev.length + "_" + Date.now(), name, pin, role: newAccountForm.role },
    ]);
    setNewAccountForm({ name: "", pin: "", role: "staff" });
    setAccountError(null);
    setShowNewAccount(false);
  }

  function removeAccount(id) {
    const target = accounts.find((a) => a.id === id);
    if (!target) return;
    const managerCount = accounts.filter((a) => a.role === "manager").length;
    if (target.role === "manager" && managerCount <= 1) {
      setAccountError("Can't remove the only manager account. Add another manager first.");
      return;
    }
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setAccountError(null);
    if (currentUser?.accountId === id) {
      setCurrentUser(null);
    }
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function findProductByCode(code) {
    const norm = code.trim().toLowerCase();
    if (!norm) return null;
    return products.find(
      (p) =>
        (p.barcode && p.barcode.trim().toLowerCase() === norm) ||
        p.sku.toLowerCase() === norm ||
        p.articleNumber.toLowerCase() === norm
    );
  }

  function handleScanSubmit() {
    const code = scanInput.trim();
    if (!code) return;
    const product = findProductByCode(code);
    if (!product) {
      setScanError(`No product matches "${code}"`);
      setScanInput("");
      return;
    }
    let newQtyForItem = 1;
    setSaleCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        newQtyForItem = existing.qty + 1;
        return prev.map((l) => (l.productId === product.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { productId: product.id, qty: 1 }];
    });
    setLastScanned({
      name: product.name,
      unitPrice: product.sellingPrice,
      qty: newQtyForItem,
      lineTotal: newQtyForItem * product.sellingPrice,
      scannedAt: Date.now(),
    });
    setScanError(null);
    setScanInput("");
  }

  function addSaleLine() {
    if (!saleForm.productId || !Number(saleForm.qty) || Number(saleForm.qty) <= 0) return;
    const addedQty = Number(saleForm.qty);
    const product = products.find((p) => p.id === saleForm.productId);
    let newQtyForItem = addedQty;
    setSaleCart((prev) => {
      const existing = prev.find((l) => l.productId === saleForm.productId);
      if (existing) {
        newQtyForItem = existing.qty + addedQty;
        return prev.map((l) =>
          l.productId === saleForm.productId ? { ...l, qty: l.qty + addedQty } : l
        );
      }
      return [...prev, { productId: saleForm.productId, qty: addedQty }];
    });
    if (product) {
      setLastScanned({
        name: product.name,
        unitPrice: product.sellingPrice,
        qty: newQtyForItem,
        lineTotal: newQtyForItem * product.sellingPrice,
        scannedAt: Date.now(),
      });
    }
    setSaleForm({ productId: "", qty: "" });
  }

  function removeSaleLine(productId) {
    setSaleCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  function completeSale() {
    if (saleCart.length === 0) return;
    const lineDetails = saleCart.map((l) => {
      const product = products.find((p) => p.id === l.productId);
      return {
        productId: l.productId,
        name: product?.name || "Unknown item",
        qty: l.qty,
        unitPrice: product?.sellingPrice || 0,
      };
    });
    const total = lineDetails.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);

    setProducts((prev) =>
      prev.map((p) => {
        const line = saleCart.find((l) => l.productId === p.id);
        if (!line) return p;
        return {
          ...p,
          stockByWarehouse: {
            ...p.stockByWarehouse,
            [warehouseId]: p.stockByWarehouse[warehouseId] - line.qty,
          },
        };
      })
    );

    setSales((prev) => [
      {
        id: "sale" + prev.length + "_" + Date.now(),
        warehouseId,
        date: todayStr(),
        timestamp: Date.now(),
        soldBy: currentUser?.name || "Unknown",
        items: lineDetails,
        total,
        amountReceived: hasAmountEntry ? amountReceivedNum : null,
        changeGiven: hasAmountEntry && changeDue > 0 ? changeDue : 0,
        closed: false,
      },
      ...prev,
    ]);
    setSaleCart([]);
    setLastScanned(null);
  }

  function runEndOfDay() {
    const today = todayStr();
    const todaysOpenSales = sales.filter(
      (s) => s.warehouseId === warehouseId && s.date === today && !s.closed
    );

    const lineMap = {};
    todaysOpenSales.forEach((s) => {
      s.items.forEach((it) => {
        if (!lineMap[it.productId]) {
          lineMap[it.productId] = { productId: it.productId, name: it.name, qty: 0, total: 0 };
        }
        lineMap[it.productId].qty += it.qty;
        lineMap[it.productId].total += it.qty * it.unitPrice;
      });
    });

    const totalSales = todaysOpenSales.reduce((sum, s) => sum + s.total, 0);

    const record = {
      id: "eod_" + warehouseId + "_" + today + "_" + Date.now(),
      warehouseId,
      date: today,
      closedAt: Date.now(),
      closedBy: currentUser?.name || "Unknown",
      salesCount: todaysOpenSales.length,
      totalSales,
      lines: Object.values(lineMap),
    };

    setEodRecords((prev) => [record, ...prev]);
    setSales((prev) =>
      prev.map((s) =>
        s.warehouseId === warehouseId && s.date === today ? { ...s, closed: true } : s
      )
    );
    setPrintEodId(record.id);
  }


  const warehouse = warehouses.find((w) => w.id === warehouseId);

  const todaysAllSales = sales.filter((s) => s.warehouseId === warehouseId && s.date === todayStr());
  const isDayClosed = eodRecords.some((r) => r.warehouseId === warehouseId && r.date === todayStr());
  const cartTotal = saleCart.reduce((sum, l) => {
    const product = products.find((p) => p.id === l.productId);
    return sum + l.qty * (product?.sellingPrice || 0);
  }, 0);
  const amountReceivedNum = Number(amountReceived) || 0;
  const changeDue = amountReceivedNum - cartTotal;
  const hasAmountEntry = amountReceived !== "";
  const todaysEodRecord = eodRecords.find((r) => r.warehouseId === warehouseId && r.date === todayStr());
  const warehouseEodRecords = eodRecords.filter((r) => r.warehouseId === warehouseId);
  const printEodRecord = eodRecords.find((r) => r.id === printEodId);

  useEffect(() => {
    if (view === "sales" && !isDayClosed && scanInputRef.current) {
      scanInputRef.current.focus();
    }
  }, [view, isDayClosed, saleCart]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase()) ||
        p.articleNumber.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === "All" || p.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const lowStockCount = products.filter(
    (p) => statusOf(p.stockByWarehouse[warehouseId], p.reorderPoint) === "low"
  ).length;

  const totalValue = products.reduce(
    (sum, p) => sum + p.stockByWarehouse[warehouseId] * p.cost,
    0
  );

  const openSessions = sessions.filter(
    (s) => s.warehouseId === warehouseId && s.status === "open"
  ).length;

  const warehouseSessions = sessions.filter((s) => s.warehouseId === warehouseId);

  function startCount() {
    const items = {};
    products.forEach((p) => {
      items[p.id] = p.stockByWarehouse[warehouseId];
    });
    setDraftCounts(items);
    setView("count");
  }

  function saveCount() {
    const items = Object.entries(draftCounts).map(([productId, countedQty]) => {
      const product = products.find((p) => p.id === productId);
      return {
        productId,
        systemQty: product.stockByWarehouse[warehouseId],
        countedQty: Number(countedQty),
      };
    });

    setProducts((prev) =>
      prev.map((p) => {
        if (draftCounts[p.id] === undefined) return p;
        return {
          ...p,
          stockByWarehouse: {
            ...p.stockByWarehouse,
            [warehouseId]: Number(draftCounts[p.id]),
          },
        };
      })
    );

    setSessions((prev) => [
      {
        id: "cs" + (prev.length + 1),
        warehouseId,
        date: new Date().toISOString().slice(0, 10),
        status: "completed",
        items,
      },
      ...prev,
    ]);
    setDraftCounts({});
    setView("dashboard");
  }

  const warehousePOs = purchaseOrders.filter((po) => po.warehouseId === warehouseId);
  const pendingPOCount = warehousePOs.filter((po) => po.status === "pending").length;
  const selectedPO = purchaseOrders.find((po) => po.id === selectedPOId);

  function openReceivePO(po) {
    const draft = {};
    po.items.forEach((it) => {
      draft[it.productId] = it.orderedQty;
    });
    setReceivingDraft(draft);
    setInvoiceTotal("");
    setSelectedPOId(po.id);
  }

  function lookupPO() {
    const match = warehousePOs.find(
      (po) =>
        po.status === "pending" &&
        po.poNumber.toLowerCase() === poLookupInput.trim().toLowerCase()
    );
    if (!match) {
      setPoLookupError(`No pending purchase order "${poLookupInput}" for ${warehouse.name}.`);
      return;
    }
    setPoLookupError(null);
    setPoLookupInput("");
    openReceivePO(match);
  }

  const systemReceivedTotal = selectedPO
    ? selectedPO.items.reduce((sum, it) => {
        const product = products.find((p) => p.id === it.productId);
        const receivedQty = Number(receivingDraft[it.productId] ?? it.orderedQty);
        return sum + receivedQty * (product?.cost || 0);
      }, 0)
    : 0;
  const invoiceTotalNum = Number(invoiceTotal) || 0;
  const invoiceDifference = invoiceTotalNum - systemReceivedTotal;
  const hasInvoiceEntry = invoiceTotal !== "";
  const invoiceMismatch = hasInvoiceEntry && Math.abs(invoiceDifference) > 0.01;

  function saveReceiving() {
    if (!selectedPO) return;
    setProducts((prev) =>
      prev.map((p) => {
        const receivedQty = receivingDraft[p.id];
        if (receivedQty === undefined) return p;
        return {
          ...p,
          stockByWarehouse: {
            ...p.stockByWarehouse,
            [warehouseId]: p.stockByWarehouse[warehouseId] + Number(receivedQty),
          },
        };
      })
    );

    setPurchaseOrders((prev) =>
      prev.map((po) =>
        po.id === selectedPO.id
          ? {
              ...po,
              status: "received",
              items: po.items.map((it) => ({
                ...it,
                receivedQty: Number(receivingDraft[it.productId] ?? 0),
              })),
            }
          : po
      )
    );

    if (invoiceMismatch) {
      setClaims((prev) => [
        {
          id: "cl" + (prev.length + 1),
          poNumber: selectedPO.poNumber,
          supplier: selectedPO.supplier,
          warehouseId,
          systemAmount: systemReceivedTotal,
          invoiceAmount: invoiceTotalNum,
          difference: invoiceDifference,
          date: new Date().toISOString().slice(0, 10),
          status: "open",
        },
        ...prev,
      ]);
    }

    setSelectedPOId(null);
    setReceivingDraft({});
    setInvoiceTotal("");
  }

  const relevantTransfers = transfers.filter(
    (t) => t.fromWarehouseId === warehouseId || t.toWarehouseId === warehouseId
  );

  const pendingIncomingTransfers = transfers.filter(
    (t) => t.toWarehouseId === warehouseId && t.status === "pending"
  );

  const warehouseClaims = claims.filter((c) => c.warehouseId === warehouseId);
  const openClaimsCount = warehouseClaims.filter((c) => c.status === "open").length;

  function resolveClaim(claimId) {
    setClaims((prev) =>
      prev.map((c) => (c.id === claimId ? { ...c, status: "resolved" } : c))
    );
  }

  const selectedNewPOSupplier = suppliers.find((s) => s.id === newPOForm.supplierId);
  const supplierCatalogProducts =
    selectedNewPOSupplier && selectedNewPOSupplier.catalog.length > 0
      ? products.filter((p) => selectedNewPOSupplier.catalog.some((c) => c.productId === p.id))
      : products;

  const activeSupplier = suppliers.find((s) => s.id === selectedSupplierId);
  const catalogProductsForActiveSupplier = activeSupplier
    ? activeSupplier.catalog
        .map((c) => ({ ...c, product: products.find((p) => p.id === c.productId) }))
        .filter((c) => c.product)
    : [];

  const lowStockProducts = products.filter(
    (p) => statusOf(p.stockByWarehouse[warehouseId], p.reorderPoint) === "low"
  );

  function addPOLine() {
    setNewPOForm((prev) => ({
      ...prev,
      lines: [...prev.lines, { productId: products[0]?.id || "", qty: "" }],
    }));
  }

  function updatePOLine(index, field, value) {
    setNewPOForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => (i === index ? { ...l, [field]: value } : l)),
    }));
  }

  function removePOLine(index) {
    setNewPOForm((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  }

  function addSupplier() {
    if (!newSupplierForm.name.trim()) return;
    const id = "s" + (suppliers.length + 1) + "_" + Date.now();
    setSuppliers((prev) => [
      ...prev,
      { id, name: newSupplierForm.name.trim(), contact: newSupplierForm.contact.trim(), catalog: [] },
    ]);
    setNewSupplierForm({ name: "", contact: "" });
    setShowNewSupplier(false);
    setSelectedSupplierId(id);
  }

  function removeSupplier(id) {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    if (selectedSupplierId === id) setSelectedSupplierId(null);
  }

  function addCatalogEntry() {
    if (!selectedSupplierId || !catalogForm.productId) return;
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id !== selectedSupplierId) return s;
        if (s.catalog.some((c) => c.productId === catalogForm.productId)) return s;
        return {
          ...s,
          catalog: [
            ...s.catalog,
            {
              productId: catalogForm.productId,
              supplierCost: Number(catalogForm.supplierCost) || 0,
              leadTimeDays: Number(catalogForm.leadTimeDays) || 0,
            },
          ],
        };
      })
    );
    setCatalogForm({ productId: "", supplierCost: "", leadTimeDays: "" });
  }

  function removeCatalogEntry(productId) {
    setSuppliers((prev) =>
      prev.map((s) =>
        s.id === selectedSupplierId
          ? { ...s, catalog: s.catalog.filter((c) => c.productId !== productId) }
          : s
      )
    );
  }

  function findSupplierForProduct(productId) {
    const directMatch = suppliers.find((s) => s.catalog.some((c) => c.productId === productId));
    if (directMatch) return directMatch.id;
    const openSupplier = suppliers.find((s) => s.catalog.length === 0);
    return openSupplier?.id || suppliers[0]?.id || "";
  }

  function quickReorder(product) {
    const suggestedQty = Math.max(product.reorderPoint * 2 - product.stockByWarehouse[warehouseId], 10);
    setNewPOForm({
      supplierId: findSupplierForProduct(product.id),
      expectedDate: "",
      lines: [{ productId: product.id, qty: String(suggestedQty) }],
    });
    setShowNewPO(true);
    setSelectedPOId(null);
    setView("receiving");
  }

  function submitNewPO() {
    const validLines = newPOForm.lines.filter((l) => l.productId && Number(l.qty) > 0);
    if (validLines.length === 0 || !newPOForm.supplierId) return;

    const supplierName = suppliers.find((s) => s.id === newPOForm.supplierId)?.name || "Unknown supplier";
    const poNumber = "PO-" + (3100 + purchaseOrders.length);
    setPurchaseOrders((prev) => [
      {
        id: "po" + prev.length,
        poNumber,
        warehouseId,
        supplier: supplierName,
        status: "pending",
        expectedDate: newPOForm.expectedDate || "TBD",
        items: validLines.map((l) => ({
          productId: l.productId,
          orderedQty: Number(l.qty),
          receivedQty: 0,
        })),
      },
      ...prev,
    ]);

    setNewPOForm({
      supplierId: suppliers[0]?.id || "",
      expectedDate: "",
      lines: [{ productId: products[0]?.id || "", qty: "" }],
    });
    setShowNewPO(false);
  }

  function openIntakeForm() {
    const hasProducts = products.length > 0;
    setIntakeForm({
      mode: hasProducts ? "existing" : "new",
      productId: hasProducts ? products[0].id : "",
      warehouseId,
      qty: "",
      costPrice: hasProducts ? String(products[0].cost) : "",
      sellingPrice: hasProducts ? String(products[0].sellingPrice) : "",
      name: "",
      category: CATEGORIES[0],
      unit: "unit",
      reorderPoint: "40",
      barcode: hasProducts ? products[0].barcode || "" : "",
    });
    setShowIntakeForm(true);
  }

  function selectIntakeProduct(productId) {
    const p = products.find((prod) => prod.id === productId);
    setIntakeForm((prev) => ({
      ...prev,
      productId,
      costPrice: p ? String(p.cost) : "",
      sellingPrice: p ? String(p.sellingPrice) : "",
      barcode: p ? p.barcode || "" : "",
    }));
  }

  function submitIntake() {
    const qtyNum = Number(intakeForm.qty);
    const costNum = Number(intakeForm.costPrice);
    const sellingNum = Number(intakeForm.sellingPrice);
    if (!qtyNum || qtyNum <= 0 || !intakeForm.warehouseId) return;

    if (intakeForm.mode === "new") {
      if (!intakeForm.name.trim()) return;
      const idx = products.length;
      const newProduct = {
        id: "p" + idx + "_" + Date.now(),
        sku: "SKU-" + (2000 + idx),
        articleNumber: "ART-" + (50000 + idx),
        barcode: intakeForm.barcode.trim(),
        name: intakeForm.name.trim(),
        category: intakeForm.category,
        unit: intakeForm.unit,
        cost: costNum || 0,
        sellingPrice: sellingNum || 0,
        reorderPoint: Number(intakeForm.reorderPoint) || 40,
        stockByWarehouse: warehouses.reduce((acc, w) => {
          acc[w.id] = w.id === intakeForm.warehouseId ? qtyNum : 0;
          return acc;
        }, {}),
      };
      setProducts((prev) => [...prev, newProduct]);
    } else {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== intakeForm.productId) return p;
          return {
            ...p,
            cost: intakeForm.costPrice !== "" ? costNum : p.cost,
            sellingPrice: intakeForm.sellingPrice !== "" ? sellingNum : p.sellingPrice,
            barcode: intakeForm.barcode.trim() !== "" ? intakeForm.barcode.trim() : p.barcode,
            stockByWarehouse: {
              ...p.stockByWarehouse,
              [intakeForm.warehouseId]: (p.stockByWarehouse[intakeForm.warehouseId] || 0) + qtyNum,
            },
          };
        })
      );
    }

    setShowIntakeForm(false);
  }

  const shrinkageEntries = warehouseSessions.flatMap((s) =>
    s.items
      .filter((it) => it.countedQty !== it.systemQty)
      .map((it) => {
        const product = products.find((p) => p.id === it.productId);
        const varianceQty = it.countedQty - it.systemQty;
        return {
          sessionId: s.id,
          date: s.date,
          product,
          varianceQty,
          costPrice: product?.cost || 0,
          value: varianceQty * (product?.cost || 0),
        };
      })
  );
  const totalShrinkageLoss = shrinkageEntries
    .filter((e) => e.value < 0)
    .reduce((sum, e) => sum + e.value, 0);
  const totalOverageValue = shrinkageEntries
    .filter((e) => e.value > 0)
    .reduce((sum, e) => sum + e.value, 0);

  const destinationOptions = warehouses.filter((w) => w.id !== warehouseId);
  const effectiveToWarehouseId = destinationOptions.some((w) => w.id === transferForm.toWarehouseId)
    ? transferForm.toWarehouseId
    : destinationOptions[0]?.id;
  const transferProduct = products.find((p) => p.id === transferForm.productId);
  const availableAtSource = transferProduct ? transferProduct.stockByWarehouse[warehouseId] : 0;
  const transferQtyNum = Number(transferForm.qty) || 0;
  const transferValid =
    transferQtyNum > 0 && transferQtyNum <= availableAtSource && effectiveToWarehouseId;

  function submitTransfer() {
    if (!transferValid) return;
    const { productId, qty } = transferForm;
    const toWarehouseId = effectiveToWarehouseId;
    const qtyNum = Number(qty);

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          stockByWarehouse: {
            ...p.stockByWarehouse,
            [warehouseId]: p.stockByWarehouse[warehouseId] - qtyNum,
          },
        };
      })
    );

    setTransfers((prev) => [
      {
        id: "tr" + (prev.length + 1),
        productId,
        fromWarehouseId: warehouseId,
        toWarehouseId,
        qty: qtyNum,
        date: new Date().toISOString().slice(0, 10),
        status: "pending",
      },
      ...prev,
    ]);

    const destinationName = warehouses.find((w) => w.id === toWarehouseId)?.name;
    setTransferMessage(
      `Sent ${qtyNum} ${transferProduct?.unit || ""} of ${transferProduct?.name} to ${destinationName}. Switch to ${destinationName} and open Approvals to confirm it.`
    );
    setTransferForm((prev) => ({ ...prev, qty: "" }));
  }

  function approveTransfer(transferId) {
    const transfer = transfers.find((t) => t.id === transferId);
    if (!transfer || transfer.status !== "pending") return;

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== transfer.productId) return p;
        return {
          ...p,
          stockByWarehouse: {
            ...p.stockByWarehouse,
            [transfer.toWarehouseId]: p.stockByWarehouse[transfer.toWarehouseId] + transfer.qty,
          },
        };
      })
    );

    setTransfers((prev) =>
      prev.map((t) => (t.id === transferId ? { ...t, status: "completed" } : t))
    );
  }

  const canSeePricing = currentUser?.role === "manager";

  if (!dataLoaded) {
    return (
      <div className="flex items-center justify-center h-screen w-full bg-gradient-to-br from-indigo-600 via-purple-600 to-fuchsia-700 font-sans">
        <p className="text-white text-sm">Loading your inventory data…</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center h-screen w-full bg-gradient-to-br from-indigo-600 via-purple-600 to-fuchsia-700 font-sans p-6">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-80">
          <p className="text-xs font-bold tracking-wide text-indigo-600 mb-1">
            D&amp;J INVENTORY MANAGEMENT SYSTEM
          </p>

          {accounts.length === 0 ? (
            <>
              <h1 className="text-lg font-semibold text-stone-900 mb-1">Set up the first account</h1>
              <p className="text-xs text-stone-400 mb-4">
                No accounts exist yet. This first account will be a Manager and can create everyone else's login afterward.
              </p>

              <label className="text-xs text-stone-500 mb-1 block">Your name</label>
              <input
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                placeholder="e.g. Daniel"
                className="w-full text-sm border border-stone-200 rounded-md px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />

              <label className="text-xs text-stone-500 mb-1 block">Choose a PIN</label>
              <input
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createFirstAccount()}
                type="password"
                placeholder="e.g. 4821"
                className="w-full text-sm border border-stone-200 rounded-md px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />

              <button
                onClick={createFirstAccount}
                disabled={!loginName.trim() || !loginPin.trim()}
                className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-2 rounded-md"
              >
                <LogIn size={15} /> Create account & sign in
              </button>
            </>
          ) : (
            <>
              <h1 className="text-lg font-semibold text-stone-900 mb-4">Sign in</h1>

              <label className="text-xs text-stone-500 mb-1 block">Your name</label>
              <select
                value={selectedLoginAccountId || ""}
                onChange={(e) => { setSelectedLoginAccountId(e.target.value); setLoginError(null); }}
                className="w-full text-sm border border-stone-200 rounded-md px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                <option value="">Select your name</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.role})
                  </option>
                ))}
              </select>

              <label className="text-xs text-stone-500 mb-1 block">PIN</label>
              <input
                value={loginPin}
                onChange={(e) => { setLoginPin(e.target.value); setLoginError(null); }}
                onKeyDown={(e) => e.key === "Enter" && attemptLogin()}
                type="password"
                placeholder="••••"
                className="w-full text-sm border border-stone-200 rounded-md px-3 py-2 mb-1 focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
              {loginError && <p className="text-xs text-red-600 mb-2">{loginError}</p>}

              <button
                onClick={attemptLogin}
                disabled={!selectedLoginAccountId || !loginPin.trim()}
                className="w-full mt-3 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-2 rounded-md"
              >
                <LogIn size={15} /> Sign in
              </button>

              <p className="text-xs text-stone-400 mt-3">
                Don't have an account? Ask a manager to add you in the Accounts tab.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @media print {
          .app-shell { display: none !important; }
          .print-only { display: block !important; }
        }
        .print-only { display: none; }
      `}</style>
      <div className="print-only p-8 font-sans text-stone-900">
        <p className="text-xs font-bold tracking-wide text-indigo-600">D&amp;J INVENTORY MANAGEMENT SYSTEM</p>
        {printTarget === "shrinkage" && (
          <>
            <h1 className="text-xl font-semibold mt-1">Shrinkage Report</h1>
            <p className="text-sm text-stone-500 mt-1">
              {warehouse.name}{warehouse.city ? ` · ${warehouse.city}` : ""} · Generated {new Date().toISOString().slice(0, 10)}
            </p>
            {canSeePricing && (
              <div className="mt-4 flex gap-8 text-sm">
                <p>
                  <span className="text-stone-500">Shrinkage value (losses): </span>
                  <strong>GHS {Math.abs(totalShrinkageLoss).toFixed(2)}</strong>
                </p>
                <p>
                  <span className="text-stone-500">Overage value: </span>
                  <strong>GHS {totalOverageValue.toFixed(2)}</strong>
                </p>
              </div>
            )}
            <table className="w-full text-sm mt-6 border-collapse">
              <thead>
                <tr className="text-left border-b border-stone-300">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Product</th>
                  <th className="py-2 pr-4 text-right">Variance qty</th>
                  {canSeePricing && <th className="py-2 pr-4 text-right">Cost price</th>}
                  {canSeePricing && <th className="py-2 text-right">Value</th>}
                </tr>
              </thead>
              <tbody>
                {shrinkageEntries.map((e, idx) => (
                  <tr key={idx} className="border-b border-stone-200">
                    <td className="py-1.5 pr-4">{e.date}</td>
                    <td className="py-1.5 pr-4">{e.product?.name}</td>
                    <td className="py-1.5 pr-4 text-right">{e.varianceQty > 0 ? `+${e.varianceQty}` : e.varianceQty}</td>
                    {canSeePricing && <td className="py-1.5 pr-4 text-right">GHS {e.costPrice.toFixed(2)}</td>}
                    {canSeePricing && (
                      <td className="py-1.5 text-right">
                        {e.value > 0 ? "+" : ""}
                        GHS {e.value.toFixed(2)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {printTarget === "eod" && printEodRecord && (
          <>
            <h1 className="text-xl font-semibold mt-1">End of Day Report</h1>
            <p className="text-sm text-stone-500 mt-1">
              {warehouse.name}{warehouse.city ? ` · ${warehouse.city}` : ""} · {printEodRecord.date}
            </p>
            <p className="text-xs text-stone-400 mt-1">
              Closed by {printEodRecord.closedBy} at {new Date(printEodRecord.closedAt).toLocaleTimeString()}
            </p>
            <div className="mt-4 flex gap-8 text-sm">
              <p>
                <span className="text-stone-500">Total sales: </span>
                <strong>GHS {printEodRecord.totalSales.toFixed(2)}</strong>
              </p>
              <p>
                <span className="text-stone-500">Transactions: </span>
                <strong>{printEodRecord.salesCount}</strong>
              </p>
            </div>
            <table className="w-full text-sm mt-6 border-collapse">
              <thead>
                <tr className="text-left border-b border-stone-300">
                  <th className="py-2 pr-4">Item</th>
                  <th className="py-2 pr-4 text-right">Qty sold</th>
                  <th className="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {printEodRecord.lines.map((l, idx) => (
                  <tr key={idx} className="border-b border-stone-200">
                    <td className="py-1.5 pr-4">{l.name}</td>
                    <td className="py-1.5 pr-4 text-right">{l.qty}</td>
                    <td className="py-1.5 text-right">GHS {l.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-stone-400 font-semibold">
                  <td className="py-2 pr-4">Total</td>
                  <td className="py-2 pr-4"></td>
                  <td className="py-2 text-right">GHS {printEodRecord.totalSales.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
      </div>
      <div className="app-shell flex h-screen w-full bg-gradient-to-br from-indigo-50 via-sky-50 to-fuchsia-50 overflow-hidden font-sans">
      {/* Sidebar */}
      <div className="w-64 bg-gradient-to-b from-indigo-600 via-purple-600 to-fuchsia-700 flex flex-col shrink-0">
        <div className="px-4 py-4 border-b border-white/20">
          <p className="text-white font-bold text-xs tracking-wide leading-snug">
            D&amp;J INVENTORY MANAGEMENT SYSTEM
          </p>
          <p className="text-indigo-100 text-xs mt-1">Stock. Orders. Control.</p>
        </div>

        <div className="px-4 py-2.5 border-b border-white/20 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{currentUser.name}</p>
            <p className="text-indigo-100 text-[11px] capitalize">{currentUser.role}</p>
          </div>
          <button
            onClick={() => { setCurrentUser(null); setLoginPin(""); setSelectedLoginAccountId(null); setLoginError(null); }}
            aria-label="Log out"
            title="Log out"
            className="text-indigo-100 hover:text-white shrink-0"
          >
            <LogOut size={15} />
          </button>
        </div>

        <div className="px-3 pt-4 pb-2">
          <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-3 mb-1.5">
            Location
          </p>
          <div className="space-y-1">
            {warehouses.map((w) =>
              editingWarehouseId === w.id ? (
                <input
                  key={w.id}
                  autoFocus
                  value={w.name}
                  onChange={(e) =>
                    setWarehouses((prev) =>
                      prev.map((wh) => (wh.id === w.id ? { ...wh, name: e.target.value } : wh))
                    )
                  }
                  onBlur={() => setEditingWarehouseId(null)}
                  onKeyDown={(e) => e.key === "Enter" && setEditingWarehouseId(null)}
                  className="w-full px-3 py-1.5 rounded-md text-sm bg-white/20 text-white border border-white/30 focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
              ) : (
                <div
                  key={w.id}
                  className={`group w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm ${
                    w.id === warehouseId
                      ? "bg-white/25 text-white"
                      : "text-indigo-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <button
                    onClick={() => {
                      setWarehouseId(w.id);
                      setSelectedPOId(null);
                      setSaleCart([]);
                      setLastScanned(null);
                      setAmountReceived("");
                      setScanInput("");
                      setScanError(null);
                    }}
                    className="flex items-center gap-2 flex-1 text-left min-w-0"
                  >
                    <WarehouseIcon size={14} className="shrink-0" />
                    <span className="truncate">{w.name}</span>
                  </button>
                  <button
                    onClick={() => setEditingWarehouseId(w.id)}
                    aria-label="Rename warehouse"
                    className="opacity-0 group-hover:opacity-100 shrink-0 text-indigo-100 hover:text-white"
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              )
            )}
          </div>
        </div>

        <div className="px-3 pt-3 space-y-4 flex-1 overflow-y-auto">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
              Overview
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavItem icon={LayoutDashboard} label="Dashboard" color="bg-blue-500" active={view === "dashboard"} onClick={() => setView("dashboard")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
              Sales
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavItem icon={ShoppingCart} label="Sales" color="bg-lime-500" active={view === "sales"} onClick={() => setView("sales")} />
              <NavItem icon={CalendarCheck} label="End of Day" color="bg-amber-500" active={view === "eod"} onClick={() => setView("eod")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
              Inventory
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavItem icon={Package} label="Stock" color="bg-emerald-500" active={view === "stock"} onClick={() => setView("stock")} />
              <NavItem icon={Tag} label="Products & pricing" color="bg-violet-500" active={view === "products"} onClick={() => setView("products")} />
              <NavItem icon={ClipboardList} label="Count session" color="bg-yellow-500" active={view === "count"} onClick={() => setView("count")} />
              <NavItem icon={Repeat} label="Transfers" color="bg-cyan-500" active={view === "transfers"} onClick={() => setView("transfers")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
              Purchasing
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavItem icon={Building2} label="Suppliers" color="bg-orange-500" active={view === "suppliers"} onClick={() => setView("suppliers")} />
              <NavItem icon={Truck} label="Receiving" color="bg-teal-500" active={view === "receiving"} onClick={() => { setSelectedPOId(null); setView("receiving"); }} />
              <NavItem
                icon={Inbox}
                label="Approvals"
                color="bg-pink-500"
                active={view === "approvals"}
                onClick={() => setView("approvals")}
                badge={pendingIncomingTransfers.length}
              />
              <NavItem
                icon={AlertOctagon}
                label="Claims"
                color="bg-red-500"
                active={view === "claims"}
                onClick={() => setView("claims")}
                badge={openClaimsCount}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
              Insights
            </p>
            <div className="grid grid-cols-2 gap-2">
              <NavItem icon={TrendingDown} label="Shrinkage" color="bg-rose-500" active={view === "shrinkage"} onClick={() => setView("shrinkage")} />
              <NavItem icon={BarChart3} label="Reports" color="bg-sky-500" active={view === "reports"} onClick={() => setView("reports")} />
            </div>
          </div>

          {canSeePricing && (
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-indigo-100 px-1.5 mb-1">
                Admin
              </p>
              <div className="grid grid-cols-2 gap-2">
                <NavItem icon={UserCog} label="Accounts" color="bg-slate-500" active={view === "accounts"} onClick={() => setView("accounts")} />
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/20">
          {canSeePricing ? (
            confirmReset ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-indigo-100">Erase all inventory data for everyone? (Accounts stay intact.)</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => { resetAllData(); setConfirmReset(false); }}
                    className="flex-1 text-xs font-medium bg-red-500 hover:bg-red-600 text-white px-2 py-1.5 rounded-md"
                  >
                    Yes, erase
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 text-xs font-medium bg-white/10 hover:bg-white/20 text-white px-2 py-1.5 rounded-md"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="text-[11px] text-indigo-100 hover:text-white"
              >
                Reset all data
              </button>
            )
          ) : (
            <p className="text-[11px] text-indigo-200">Signed in as Staff</p>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-4 border-b-4 border-indigo-400 bg-white flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-stone-900">
              {view === "dashboard" && "Dashboard"}
              {view === "sales" && "Sales"}
              {view === "eod" && "End of Day"}
              {view === "stock" && "Stock levels"}
              {view === "products" && "Products & pricing"}
              {view === "suppliers" && "Suppliers"}
              {view === "receiving" && (selectedPO ? `Receive ${selectedPO.poNumber}` : "Receiving")}
              {view === "approvals" && "Incoming transfer approvals"}
              {view === "claims" && "Supplier claims"}
              {view === "count" && "Count session"}
              {view === "transfers" && "Transfers"}
              {view === "shrinkage" && "Shrinkage report"}
              {view === "reports" && "Reports"}
              {view === "accounts" && "Accounts"}
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              {warehouse.name}{warehouse.city ? ` · ${warehouse.city}` : ""}
            </p>
          </div>
          {view === "stock" && (
            <button
              onClick={startCount}
              disabled={products.length === 0}
              title={products.length === 0 ? "Add products first" : undefined}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Plus size={15} /> New count
            </button>
          )}
          {view === "receiving" && !selectedPO && (
            <button
              onClick={() => setShowNewPO((v) => !v)}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Plus size={15} /> New purchase order
            </button>
          )}
          {view === "products" && (
            <button
              onClick={openIntakeForm}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Plus size={15} /> Add stock
            </button>
          )}
          {view === "suppliers" && !selectedSupplierId && (
            <button
              onClick={() => setShowNewSupplier((v) => !v)}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Plus size={15} /> Add supplier
            </button>
          )}
          {view === "shrinkage" && (
            <button
              onClick={() => { setPrintTarget("shrinkage"); window.print(); }}
              className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Printer size={15} /> Print report
            </button>
          )}
          {view === "accounts" && (
            <button
              onClick={() => setShowNewAccount((v) => !v)}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-3 py-1.5 rounded-md"
            >
              <Plus size={15} /> Add account
            </button>
          )}
        </div>

        <div className="p-6">
          {storageError && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-2.5">
              {storageError}
            </div>
          )}
          {view === "dashboard" && (
            <div className="space-y-6">
              {(products.length === 0 || suppliers.length === 0) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm font-medium text-stone-900 mb-2">Getting started</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className={warehouses.every((w) => !/^Warehouse \d$/.test(w.name)) ? "text-emerald-600" : "text-stone-300"}
                      />
                      <span className="text-stone-700">Rename your warehouses (sidebar, hover a name)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={15} className={suppliers.length > 0 ? "text-emerald-600" : "text-stone-300"} />
                      <span className="text-stone-700">
                        Add your suppliers —{" "}
                        <button onClick={() => setView("suppliers")} className="underline hover:text-stone-900">
                          Suppliers tab
                        </button>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={15} className={products.length > 0 ? "text-emerald-600" : "text-stone-300"} />
                      <span className="text-stone-700">
                        Add your first articles and stock —{" "}
                        <button onClick={() => setView("products")} className="underline hover:text-stone-900">
                          Products & pricing tab
                        </button>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={15} className={purchaseOrders.length > 0 ? "text-emerald-600" : "text-stone-300"} />
                      <span className="text-stone-700">
                        Create your first purchase order —{" "}
                        <button onClick={() => { setSelectedPOId(null); setView("receiving"); }} className="underline hover:text-stone-900">
                          Receiving tab
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className={`grid gap-3 ${canSeePricing ? "grid-cols-6" : "grid-cols-5"}`}>
                <MetricCard label="Total SKUs" value={products.length} />
                <MetricCard
                  label="Low stock items"
                  value={lowStockCount}
                  tone={lowStockCount > 0 ? "text-red-600" : "text-stone-900"}
                />
                <MetricCard label="Open counts" value={openSessions} />
                <MetricCard
                  label="Purchase orders due"
                  value={pendingPOCount}
                  tone={pendingPOCount > 0 ? "text-amber-600" : "text-stone-900"}
                />
                <MetricCard
                  label="Today's sales"
                  value={`GHS ${todaysAllSales.reduce((sum, s) => sum + s.total, 0).toFixed(0)}`}
                  sub={`${todaysAllSales.length} transaction${todaysAllSales.length === 1 ? "" : "s"}`}
                />
                {canSeePricing && (
                  <MetricCard
                    label="Inventory value"
                    value={`GHS ${totalValue.toFixed(0)}`}
                  />
                )}
              </div>

              {lowStockProducts.length > 0 && (
                <div className="bg-white rounded-lg border border-red-200">
                  <div className="px-4 py-3 border-b border-red-100 flex items-center gap-2">
                    <AlertTriangle size={15} className="text-red-500" />
                    <p className="text-sm font-medium text-stone-900">Reorder suggestions</p>
                  </div>
                  <div className="divide-y divide-stone-100">
                    {lowStockProducts.map((p) => (
                      <div key={p.id} className="px-4 py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="text-stone-800">{p.name}</p>
                          <p className="text-xs text-stone-400">
                            {p.stockByWarehouse[warehouseId]} {p.unit} on hand · reorder point {p.reorderPoint}
                          </p>
                        </div>
                        <button
                          onClick={() => quickReorder(p)}
                          className="flex items-center gap-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 rounded-md"
                        >
                          <Plus size={13} /> Create PO
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">Recent count sessions</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {warehouseSessions.length === 0 && (
                    <p className="px-4 py-6 text-sm text-stone-400">No counts recorded yet for this location.</p>
                  )}
                  {warehouseSessions.slice(0, 5).map((s) => {
                    const variance = s.items.reduce(
                      (sum, it) => sum + Math.abs(it.countedQty - it.systemQty),
                      0
                    );
                    return (
                      <div key={s.id} className="px-4 py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-medium text-stone-800">{s.date}</p>
                          <p className="text-xs text-stone-400">{s.items.length} items counted</p>
                        </div>
                        <span
                          className={`text-xs font-medium px-2 py-1 rounded-full ${
                            variance === 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {variance === 0 ? "No variance" : `${variance} units variance`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === "sales" && (
            <div className="space-y-4">
              {isDayClosed && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-md px-4 py-2.5">
                  Today's sales are closed for {warehouse.name}. New sales will start fresh tomorrow.
                </div>
              )}

              {!isDayClosed && (
                <div className="bg-white rounded-lg border border-lime-200 p-4 space-y-2">
                  <p className="text-sm font-medium text-stone-900">Scan barcode</p>
                  <div className="flex items-center gap-2">
                    <ShoppingCart size={16} className="text-lime-600 shrink-0" />
                    <input
                      ref={scanInputRef}
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleScanSubmit()}
                      placeholder="Click here, then scan — each scan adds 1 unit"
                      className="flex-1 text-sm font-mono border border-stone-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-300"
                    />
                  </div>
                  {scanError && <p className="text-xs text-red-600">{scanError}</p>}
                  <p className="text-xs text-stone-400">
                    Works with any USB or Bluetooth barcode scanner — they type like a keyboard, so just click this box first and start scanning. Matches against barcode, SKU, or article number.
                  </p>

                  {lastScanned && (
                    <div className="mt-2 bg-stone-900 rounded-lg p-4 flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-white text-lg font-semibold truncate">{lastScanned.name}</p>
                        <p className="text-stone-400 text-sm">
                          GHS {lastScanned.unitPrice.toFixed(2)} each
                          {lastScanned.qty > 1 && ` × ${lastScanned.qty}`}
                        </p>
                      </div>
                      <p className="text-lime-400 text-3xl font-bold font-mono shrink-0 ml-4">
                        GHS {lastScanned.lineTotal.toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {!isDayClosed && (
                <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                  <p className="text-sm font-medium text-stone-900">Ring up a sale</p>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="text-xs text-stone-500 mb-1 block">Product</label>
                      <select
                        value={saleForm.productId}
                        onChange={(e) => setSaleForm((prev) => ({ ...prev, productId: e.target.value }))}
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      >
                        <option value="">Select a product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.stockByWarehouse[warehouseId]} {p.unit} on hand)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-24">
                      <label className="text-xs text-stone-500 mb-1 block">Qty</label>
                      <input
                        type="number"
                        value={saleForm.qty}
                        onChange={(e) => setSaleForm((prev) => ({ ...prev, qty: e.target.value }))}
                        placeholder="0"
                        className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                    <button
                      onClick={addSaleLine}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>

                  {saleCart.length > 0 && (
                    <div className="border-t border-stone-100 pt-3 space-y-2">
                      {saleCart.map((l) => {
                        const product = products.find((p) => p.id === l.productId);
                        const available = product?.stockByWarehouse[warehouseId] || 0;
                        const overSelling = l.qty > available;
                        return (
                          <div key={l.productId} className="flex items-center justify-between text-sm">
                            <div>
                              <span className="text-stone-800">{product?.name}</span>
                              <span className="text-stone-400"> × {l.qty}</span>
                              {overSelling && (
                                <span className="text-red-600 text-xs ml-2">only {available} in stock</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-stone-600">
                                GHS {(l.qty * (product?.sellingPrice || 0)).toFixed(2)}
                              </span>
                              <button onClick={() => removeSaleLine(l.productId)} aria-label="Remove">
                                <X size={14} className="text-stone-400 hover:text-red-600" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between text-sm font-medium pt-2 border-t border-stone-100">
                        <span>Total</span>
                        <span className="font-mono">GHS {cartTotal.toFixed(2)}</span>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <label className="text-sm text-stone-500 shrink-0">Cash received</label>
                        <input
                          type="number"
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                          placeholder="0.00"
                          className="w-32 text-right font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>

                      {hasAmountEntry && (
                        <div
                          className={`flex items-center justify-between rounded-md px-3 py-2 ${
                            changeDue < 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <span className="text-sm font-medium">
                            {changeDue < 0 ? "Still owing" : "Change due"}
                          </span>
                          <span className="font-mono text-lg font-bold">
                            GHS {Math.abs(changeDue).toFixed(2)}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          onClick={() => { completeSale(); setAmountReceived(""); }}
                          disabled={saleCart.some((l) => {
                            const p = products.find((pr) => pr.id === l.productId);
                            return l.qty > (p?.stockByWarehouse[warehouseId] || 0);
                          })}
                          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                        >
                          <ShoppingCart size={14} /> Complete sale
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">Today's sales — {warehouse.name}</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {todaysAllSales.length === 0 && (
                    <p className="px-4 py-6 text-sm text-stone-400">No sales recorded yet today.</p>
                  )}
                  {todaysAllSales.map((s) => (
                    <div key={s.id} className="px-4 py-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-stone-800">
                          {new Date(s.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {s.soldBy}
                        </span>
                        <span className="font-mono text-stone-800">GHS {s.total.toFixed(2)}</span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        {s.items.map((it) => `${it.name} ×${it.qty}`).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === "eod" && (
            <div className="space-y-4">
              {!isDayClosed ? (
                <div className="bg-white rounded-lg border border-stone-200 p-6 text-center">
                  <CalendarCheck size={28} className="mx-auto text-amber-500" />
                  <p className="mt-3 text-sm text-stone-700">
                    {todaysAllSales.length} sale{todaysAllSales.length === 1 ? "" : "s"} recorded today for {warehouse.name}.
                  </p>
                  <p className="text-xs text-stone-400 mt-1">
                    Closing the day totals everything up, locks today's sales, and gives you a printable report.
                  </p>
                  <button
                    onClick={runEndOfDay}
                    className="mt-4 inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-4 py-2 rounded-md"
                  >
                    <CalendarCheck size={15} /> Close today & generate report
                  </button>
                </div>
              ) : (
                todaysEodRecord && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <p className="text-sm font-medium text-stone-900">
                      Today is closed — {todaysEodRecord.salesCount} sale{todaysEodRecord.salesCount === 1 ? "" : "s"}, GHS {todaysEodRecord.totalSales.toFixed(2)} total
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Closed by {todaysEodRecord.closedBy} at {new Date(todaysEodRecord.closedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    <button
                      onClick={() => { setPrintEodId(todaysEodRecord.id); setPrintTarget("eod"); window.print(); }}
                      className="mt-3 flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Printer size={14} /> Print today's report
                    </button>
                  </div>
                )
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">Past end-of-day reports — {warehouse.name}</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {warehouseEodRecords.length === 0 && (
                    <p className="px-4 py-6 text-sm text-stone-400">No days closed yet.</p>
                  )}
                  {warehouseEodRecords.map((r) => (
                    <div key={r.id} className="px-4 py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="text-stone-800">{r.date}</p>
                        <p className="text-xs text-stone-400">
                          {r.salesCount} sale{r.salesCount === 1 ? "" : "s"} · closed by {r.closedBy}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-stone-600">GHS {r.totalSales.toFixed(2)}</span>
                        <button
                          onClick={() => { setPrintEodId(r.id); setPrintTarget("eod"); window.print(); }}
                          className="flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900"
                        >
                          <Printer size={13} /> Print
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === "stock" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, SKU, or article no."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="text-sm border border-stone-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  <option>All</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                      <th className="px-4 py-2.5 font-medium">SKU</th>
                      <th className="px-4 py-2.5 font-medium">Article no.</th>
                      <th className="px-4 py-2.5 font-medium">Product</th>
                      <th className="px-4 py-2.5 font-medium">Category</th>
                      <th className="px-4 py-2.5 font-medium text-right">On hand</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredProducts.map((p) => {
                      const qty = p.stockByWarehouse[warehouseId];
                      const status = statusOf(qty, p.reorderPoint);
                      const s = statusStyle[status];
                      return (
                        <tr key={p.id} className="hover:bg-stone-50">
                          <td className="px-4 py-2.5 font-mono text-xs text-stone-500">{p.sku}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-stone-500">{p.articleNumber}</td>
                          <td className="px-4 py-2.5 text-stone-800">{p.name}</td>
                          <td className="px-4 py-2.5 text-stone-500">{p.category}</td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {qty} {p.unit}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border ${s.bg} ${s.text} ${s.border}`}>
                              {status === "low" ? <AlertTriangle size={11} /> : <CheckCircle2 size={11} />}
                              {s.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {view === "products" && (
            <div className="space-y-4">
              {showIntakeForm && (
                <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-stone-900">Add stock into a warehouse</p>
                    <button onClick={() => setShowIntakeForm(false)} aria-label="Close">
                      <X size={16} className="text-stone-400" />
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setIntakeForm((prev) => ({ ...prev, mode: "existing" }))}
                      className={`text-xs font-medium px-3 py-1.5 rounded-md ${
                        intakeForm.mode === "existing" ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      Existing product
                    </button>
                    <button
                      onClick={() => setIntakeForm((prev) => ({ ...prev, mode: "new" }))}
                      className={`text-xs font-medium px-3 py-1.5 rounded-md ${
                        intakeForm.mode === "new" ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      New product
                    </button>
                  </div>

                  {intakeForm.mode === "existing" ? (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Product</label>
                        <select
                          value={intakeForm.productId}
                          onChange={(e) => selectIntakeProduct(e.target.value)}
                          className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Barcode (optional)</label>
                        <input
                          value={intakeForm.barcode}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, barcode: e.target.value }))}
                          placeholder="Scan it now, or type it, or leave blank"
                          className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="text-xs text-stone-500 mb-1 block">Product name</label>
                        <input
                          value={intakeForm.name}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, name: e.target.value }))}
                          placeholder="e.g. Yam tubers"
                          className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Category</label>
                        <select
                          value={intakeForm.category}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, category: e.target.value }))}
                          className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Unit</label>
                        <input
                          value={intakeForm.unit}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, unit: e.target.value }))}
                          placeholder="e.g. bag, crate, unit"
                          className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Reorder point</label>
                        <input
                          type="number"
                          value={intakeForm.reorderPoint}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, reorderPoint: e.target.value }))}
                          className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs text-stone-500 mb-1 block">Barcode (optional)</label>
                        <input
                          value={intakeForm.barcode}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, barcode: e.target.value }))}
                          placeholder="Scan it now, or type it, or leave blank and add later"
                          className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                    </div>
                  )}

                  <div className={`grid gap-3 ${canSeePricing ? "grid-cols-4" : "grid-cols-2"}`}>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Warehouse</label>
                      <select
                        value={intakeForm.warehouseId}
                        onChange={(e) => setIntakeForm((prev) => ({ ...prev, warehouseId: e.target.value }))}
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      >
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Quantity</label>
                      <input
                        type="number"
                        value={intakeForm.qty}
                        onChange={(e) => setIntakeForm((prev) => ({ ...prev, qty: e.target.value }))}
                        placeholder="0"
                        className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                    {canSeePricing && (
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Cost price</label>
                        <input
                          type="number"
                          value={intakeForm.costPrice}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, costPrice: e.target.value }))}
                          placeholder="0.00"
                          className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                    )}
                    {canSeePricing && (
                      <div>
                        <label className="text-xs text-stone-500 mb-1 block">Selling price</label>
                        <input
                          type="number"
                          value={intakeForm.sellingPrice}
                          onChange={(e) => setIntakeForm((prev) => ({ ...prev, sellingPrice: e.target.value }))}
                          placeholder="0.00"
                          className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                    )}
                  </div>
                  {!canSeePricing && (
                    <p className="text-xs text-stone-400">
                      Pricing is set by a manager. New products are saved with a placeholder price of 0 until a manager updates them.
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      onClick={submitIntake}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={14} /> Save
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                      <th className="px-4 py-2.5 font-medium">SKU</th>
                      <th className="px-4 py-2.5 font-medium">Barcode</th>
                      <th className="px-4 py-2.5 font-medium">Product</th>
                      <th className="px-4 py-2.5 font-medium">Category</th>
                      {canSeePricing && <th className="px-4 py-2.5 font-medium text-right">Cost price</th>}
                      {canSeePricing && <th className="px-4 py-2.5 font-medium text-right">Selling price</th>}
                      <th className="px-4 py-2.5 font-medium text-right">Qty @ {warehouse.name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-stone-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-stone-500">{p.sku}</td>
                        <td className="px-4 py-2.5">
                          <input
                            value={p.barcode || ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              setProducts((prev) =>
                                prev.map((prod) => (prod.id === p.id ? { ...prod, barcode: v } : prod))
                              );
                            }}
                            placeholder="Scan or type"
                            className="w-28 font-mono text-xs border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-300"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-stone-800">{p.name}</td>
                        <td className="px-4 py-2.5 text-stone-500">{p.category}</td>
                        {canSeePricing && (
                          <td className="px-4 py-2.5 text-right">
                            <input
                              type="number"
                              value={p.cost}
                              onChange={(e) => {
                                const v = Number(e.target.value) || 0;
                                setProducts((prev) =>
                                  prev.map((prod) => (prod.id === p.id ? { ...prod, cost: v } : prod))
                                );
                              }}
                              className="w-20 text-right font-mono border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-300"
                            />
                          </td>
                        )}
                        {canSeePricing && (
                          <td className="px-4 py-2.5 text-right">
                            <input
                              type="number"
                              value={p.sellingPrice}
                              onChange={(e) => {
                                const v = Number(e.target.value) || 0;
                                setProducts((prev) =>
                                  prev.map((prod) => (prod.id === p.id ? { ...prod, sellingPrice: v } : prod))
                                );
                              }}
                              className="w-20 text-right font-mono border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-300"
                            />
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right font-mono">
                          {p.stockByWarehouse[warehouseId]} {p.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {view === "suppliers" && !selectedSupplierId && (
            <div className="space-y-4">
              {showNewSupplier && (
                <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-stone-900">Add supplier</p>
                    <button onClick={() => setShowNewSupplier(false)} aria-label="Close">
                      <X size={16} className="text-stone-400" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Supplier name</label>
                      <input
                        value={newSupplierForm.name}
                        onChange={(e) => setNewSupplierForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g. Volta Beverages Ltd"
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Contact (phone/email)</label>
                      <input
                        value={newSupplierForm.contact}
                        onChange={(e) => setNewSupplierForm((prev) => ({ ...prev, contact: e.target.value }))}
                        placeholder="Optional"
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={addSupplier}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={14} /> Save supplier
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="divide-y divide-stone-100">
                  {suppliers.length === 0 && (
                    <div className="px-4 py-8 text-center">
                      <Building2 size={26} className="mx-auto text-stone-300" />
                      <p className="mt-3 text-sm text-stone-400">No suppliers yet. Add one to start ordering.</p>
                    </div>
                  )}
                  {suppliers.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedSupplierId(s.id)}
                      className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-stone-50 text-left"
                    >
                      <div>
                        <p className="text-stone-800 font-medium">{s.name}</p>
                        <p className="text-xs text-stone-400">
                          {s.contact || "No contact on file"} · {s.catalog.length} article{s.catalog.length === 1 ? "" : "s"} in catalog
                        </p>
                      </div>
                      <ChevronRight size={16} className="text-stone-300" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === "suppliers" && selectedSupplierId && activeSupplier && (
            <div className="space-y-4">
              <button
                onClick={() => setSelectedSupplierId(null)}
                className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
              >
                <ChevronLeft size={14} /> Back to suppliers
              </button>

              <div className="bg-white rounded-lg border border-stone-200 p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-stone-900">{activeSupplier.name}</p>
                  <p className="text-xs text-stone-400">{activeSupplier.contact || "No contact on file"}</p>
                </div>
                <button
                  onClick={() => removeSupplier(activeSupplier.id)}
                  className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                >
                  <Trash2 size={13} /> Remove supplier
                </button>
              </div>

              <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                <p className="text-sm font-medium text-stone-900">Add article to catalog</p>
                <div className="grid grid-cols-4 gap-3 items-end">
                  <div className={canSeePricing ? "col-span-2" : "col-span-3"}>
                    <label className="text-xs text-stone-500 mb-1 block">Product</label>
                    <select
                      value={catalogForm.productId}
                      onChange={(e) => setCatalogForm((prev) => ({ ...prev, productId: e.target.value }))}
                      className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    >
                      <option value="">Select a product</option>
                      {products
                        .filter((p) => !activeSupplier.catalog.some((c) => c.productId === p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  {canSeePricing && (
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Supplier cost</label>
                      <input
                        type="number"
                        value={catalogForm.supplierCost}
                        onChange={(e) => setCatalogForm((prev) => ({ ...prev, supplierCost: e.target.value }))}
                        placeholder="0.00"
                        className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">Lead time (days)</label>
                    <input
                      type="number"
                      value={catalogForm.leadTimeDays}
                      onChange={(e) => setCatalogForm((prev) => ({ ...prev, leadTimeDays: e.target.value }))}
                      placeholder="0"
                      className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={addCatalogEntry}
                    disabled={!catalogForm.productId}
                    className="flex items-center gap-1.5 text-xs font-medium bg-stone-900 hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 text-white px-3 py-1.5 rounded-md"
                  >
                    <Plus size={13} /> Add to catalog
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">Catalog</p>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                      <th className="px-4 py-2.5 font-medium">Product</th>
                      {canSeePricing && <th className="px-4 py-2.5 font-medium text-right">Supplier cost</th>}
                      <th className="px-4 py-2.5 font-medium text-right">Lead time</th>
                      <th className="px-4 py-2.5 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {catalogProductsForActiveSupplier.length === 0 && (
                      <tr>
                        <td colSpan={canSeePricing ? 4 : 3} className="px-4 py-6 text-center text-sm text-stone-400">
                          No articles in this supplier's catalog yet.
                        </td>
                      </tr>
                    )}
                    {catalogProductsForActiveSupplier.map((c) => (
                      <tr key={c.productId}>
                        <td className="px-4 py-2 text-stone-800">{c.product.name}</td>
                        {canSeePricing && (
                          <td className="px-4 py-2 text-right font-mono text-stone-500">
                            GHS {c.supplierCost.toFixed(2)}
                          </td>
                        )}
                        <td className="px-4 py-2 text-right font-mono text-stone-500">{c.leadTimeDays}d</td>
                        <td className="px-4 py-2 text-right">
                          <button
                            onClick={() => removeCatalogEntry(c.productId)}
                            aria-label="Remove from catalog"
                            className="text-stone-400 hover:text-red-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {view === "accounts" && (
            <div className="space-y-4">
              {showNewAccount && (
                <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-stone-900">Add account</p>
                    <button onClick={() => { setShowNewAccount(false); setAccountError(null); }} aria-label="Close">
                      <X size={16} className="text-stone-400" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Name</label>
                      <input
                        value={newAccountForm.name}
                        onChange={(e) => setNewAccountForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g. Ama"
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">PIN</label>
                      <input
                        value={newAccountForm.pin}
                        onChange={(e) => setNewAccountForm((prev) => ({ ...prev, pin: e.target.value }))}
                        placeholder="e.g. 1234"
                        className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Role</label>
                      <select
                        value={newAccountForm.role}
                        onChange={(e) => setNewAccountForm((prev) => ({ ...prev, role: e.target.value }))}
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      >
                        <option value="staff">Staff</option>
                        <option value="manager">Manager</option>
                      </select>
                    </div>
                  </div>
                  {accountError && <p className="text-xs text-red-600">{accountError}</p>}
                  <div className="flex justify-end">
                    <button
                      onClick={addAccount}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={14} /> Save account
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">All accounts</p>
                  <p className="text-xs text-stone-400 mt-0.5">PINs aren't shown here for anyone's security — only the account holder should know theirs.</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {accounts.length === 0 && (
                    <div className="px-4 py-8 text-center">
                      <UserCog size={26} className="mx-auto text-stone-300" />
                      <p className="mt-3 text-sm text-stone-400">No accounts yet.</p>
                    </div>
                  )}
                  {accounts.map((a) => (
                    <div key={a.id} className="px-4 py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="text-stone-800 font-medium">
                          {a.name} {a.id === currentUser?.accountId && <span className="text-xs text-stone-400">(you)</span>}
                        </p>
                        <p className="text-xs text-stone-400 capitalize">{a.role}</p>
                      </div>
                      <button
                        onClick={() => removeAccount(a.id)}
                        className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                  ))}
                </div>
                {accountError && !showNewAccount && (
                  <p className="text-xs text-red-600 px-4 pb-3">{accountError}</p>
                )}
              </div>
            </div>
          )}

          {view === "receiving" && !selectedPO && (
            <div className="space-y-4">
              <div className="bg-white rounded-lg border border-stone-200 p-4">
                <p className="text-sm font-medium text-stone-900 mb-2">
                  Supplier delivery arrived? Enter the PO number
                </p>
                <div className="flex items-center gap-2">
                  <input
                    value={poLookupInput}
                    onChange={(e) => {
                      setPoLookupInput(e.target.value);
                      setPoLookupError(null);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && lookupPO()}
                    placeholder="e.g. PO-3001"
                    className="flex-1 text-sm font-mono border border-stone-200 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  <button
                    onClick={lookupPO}
                    className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                  >
                    <Search size={14} /> Find order
                  </button>
                </div>
                {poLookupError && (
                  <p className="text-xs text-red-600 mt-2">{poLookupError}</p>
                )}
                <p className="text-xs text-stone-400 mt-2">
                  This pulls up what was ordered and the quantity so you can check it against what arrived — or pick a pending order from the list below.
                </p>
              </div>

              {showNewPO && (
                <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-stone-900">New purchase order</p>
                    <button onClick={() => setShowNewPO(false)} aria-label="Close">
                      <X size={16} className="text-stone-400" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Supplier</label>
                      <select
                        value={suppliers.some((s) => s.id === newPOForm.supplierId) ? newPOForm.supplierId : ""}
                        onChange={(e) => setNewPOForm((prev) => ({ ...prev, supplierId: e.target.value }))}
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      >
                        <option value="">Select a supplier</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      {suppliers.length === 0 && (
                        <p className="text-xs text-amber-600 mt-1">
                          No suppliers yet — add one in the Suppliers tab first.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs text-stone-500 mb-1 block">Expected date</label>
                      <input
                        type="date"
                        value={newPOForm.expectedDate}
                        onChange={(e) => setNewPOForm((prev) => ({ ...prev, expectedDate: e.target.value }))}
                        className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                    </div>
                  </div>
                  {selectedNewPOSupplier && selectedNewPOSupplier.catalog.length === 0 && (
                    <p className="text-xs text-stone-400">
                      {selectedNewPOSupplier.name}'s catalog is empty — showing all products below. Add articles to their catalog in the Suppliers tab for a filtered list next time.
                    </p>
                  )}

                  <div className="space-y-2">
                    {newPOForm.lines.map((line, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={line.productId}
                          onChange={(e) => updatePOLine(idx, "productId", e.target.value)}
                          className="flex-1 text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        >
                          <option value="">Select a product</option>
                          {supplierCatalogProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          value={line.qty}
                          onChange={(e) => updatePOLine(idx, "qty", e.target.value)}
                          placeholder="Qty"
                          className="w-24 text-right font-mono text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                        <button
                          onClick={() => removePOLine(idx)}
                          disabled={newPOForm.lines.length === 1}
                          aria-label="Remove line"
                          className="text-stone-400 hover:text-red-600 disabled:opacity-30"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      onClick={addPOLine}
                      className="flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900"
                    >
                      <Plus size={13} /> Add line
                    </button>
                    <button
                      onClick={submitNewPO}
                      disabled={!newPOForm.supplierId}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={14} /> Create order
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <table className="w-full text-sm">
                <thead>
                  <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                    <th className="px-4 py-2.5 font-medium">PO number</th>
                    <th className="px-4 py-2.5 font-medium">Supplier</th>
                    <th className="px-4 py-2.5 font-medium">Expected</th>
                    <th className="px-4 py-2.5 font-medium">Lines</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {warehousePOs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-sm text-stone-400 text-center">
                        No purchase orders for this location.
                      </td>
                    </tr>
                  )}
                  {warehousePOs.map((po) => (
                    <tr key={po.id} className="hover:bg-stone-50">
                      <td className="px-4 py-2.5 font-mono text-xs text-stone-500">{po.poNumber}</td>
                      <td className="px-4 py-2.5 text-stone-800">{po.supplier}</td>
                      <td className="px-4 py-2.5 text-stone-500">{po.expectedDate}</td>
                      <td className="px-4 py-2.5 text-stone-500">{po.items.length}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border ${
                            po.status === "received"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {po.status === "received" ? <CheckCircle2 size={11} /> : <Truck size={11} />}
                          {po.status === "received" ? "Received" : "Pending"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {po.status === "pending" && (
                          <button
                            onClick={() => openReceivePO(po)}
                            className="text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white px-2.5 py-1.5 rounded-md"
                          >
                            Receive
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {view === "receiving" && selectedPO && (
            <div className="space-y-3">
              <button
                onClick={() => setSelectedPOId(null)}
                className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
              >
                <ChevronLeft size={14} /> Back to purchase orders
              </button>
              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-stone-900">{selectedPO.poNumber}</p>
                    <p className="text-xs text-stone-500">{selectedPO.supplier} · expected {selectedPO.expectedDate}</p>
                  </div>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                      <th className="px-4 py-2.5 font-medium">Product</th>
                      <th className="px-4 py-2.5 font-medium text-right">Ordered qty</th>
                      <th className="px-4 py-2.5 font-medium text-right">Received qty</th>
                      <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {selectedPO.items.map((it) => {
                      const product = products.find((p) => p.id === it.productId);
                      const received = receivingDraft[it.productId] ?? it.orderedQty;
                      const variance = Number(received) - it.orderedQty;
                      return (
                        <tr key={it.productId}>
                          <td className="px-4 py-2 text-stone-800">{product?.name}</td>
                          <td className="px-4 py-2 text-right font-mono text-stone-500">{it.orderedQty}</td>
                          <td className="px-4 py-2 text-right">
                            <input
                              type="number"
                              value={received}
                              onChange={(e) =>
                                setReceivingDraft((prev) => ({ ...prev, [it.productId]: e.target.value }))
                              }
                              className="w-20 text-right font-mono border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-300"
                            />
                          </td>
                          <td className={`px-4 py-2 text-right font-mono ${
                            variance === 0 ? "text-stone-400" : variance > 0 ? "text-emerald-600" : "text-red-600"
                          }`}>
                            {variance > 0 ? `+${variance}` : variance}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-3 border-t border-stone-200 space-y-3">
                  {canSeePricing ? (
                    <>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-stone-500">System total (received qty × unit cost)</span>
                        <span className="font-mono text-stone-800">GHS {systemReceivedTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-sm text-stone-500 shrink-0">Supplier invoice total</label>
                        <input
                          type="number"
                          value={invoiceTotal}
                          onChange={(e) => setInvoiceTotal(e.target.value)}
                          placeholder="0.00"
                          className="w-32 text-right font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                      </div>
                      {hasInvoiceEntry && (
                        <div
                          className={`flex items-center justify-between text-sm rounded-md px-3 py-2 ${
                            invoiceMismatch ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <span>{invoiceMismatch ? "Doesn't match system total" : "Matches system total"}</span>
                          <span className="font-mono">
                            {invoiceDifference > 0 ? "+" : ""}
                            GHS {invoiceDifference.toFixed(2)}
                          </span>
                        </div>
                      )}
                      {invoiceMismatch && (
                        <p className="text-xs text-stone-400">
                          Confirming receipt will log a claim against {selectedPO.supplier} for this difference.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-stone-400">
                      Invoice matching is available to managers. A manager can review pricing for this delivery afterward.
                    </p>
                  )}
                  <div className="flex justify-end">
                    <button
                      onClick={saveReceiving}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={15} /> Confirm receipt
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === "count" && (
            <div className="space-y-4">
              {Object.keys(draftCounts).length === 0 ? (
                <div className="bg-white rounded-lg border border-stone-200 p-8 text-center">
                  <ClipboardList size={28} className="mx-auto text-stone-300" />
                  {products.length === 0 ? (
                    <>
                      <p className="mt-3 text-sm text-stone-500">
                        No products in the catalog yet — nothing to count.
                      </p>
                      <button
                        onClick={() => setView("products")}
                        className="mt-4 inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                      >
                        <Tag size={15} /> Add products first
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="mt-3 text-sm text-stone-500">No active count session.</p>
                      <button
                        onClick={startCount}
                        className="mt-4 inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                      >
                        <Plus size={15} /> Start count for {warehouse.name}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                        <th className="px-4 py-2.5 font-medium">Product</th>
                        <th className="px-4 py-2.5 font-medium text-right">System qty</th>
                        <th className="px-4 py-2.5 font-medium text-right">Counted qty</th>
                        <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {products.map((p) => {
                        const systemQty = p.stockByWarehouse[warehouseId];
                        const counted = draftCounts[p.id] ?? systemQty;
                        const variance = Number(counted) - systemQty;
                        return (
                          <tr key={p.id}>
                            <td className="px-4 py-2 text-stone-800">{p.name}</td>
                            <td className="px-4 py-2 text-right font-mono text-stone-500">{systemQty}</td>
                            <td className="px-4 py-2 text-right">
                              <input
                                type="number"
                                value={counted}
                                onChange={(e) =>
                                  setDraftCounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                className="w-20 text-right font-mono border border-stone-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-300"
                              />
                            </td>
                            <td className={`px-4 py-2 text-right font-mono ${
                              variance === 0
                                ? "text-stone-400"
                                : variance > 0
                                ? "text-emerald-600"
                                : "text-red-600"
                            }`}>
                              {variance > 0 ? `+${variance}` : variance}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="px-4 py-3 border-t border-stone-200 flex justify-end">
                    <button
                      onClick={saveCount}
                      className="flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                    >
                      <Save size={15} /> Save count
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {view === "approvals" && (
            <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-stone-200">
                <p className="text-sm font-medium text-stone-900">
                  Incoming stock for {warehouse.name}
                </p>
                <p className="text-xs text-stone-400 mt-0.5">
                  Confirm what actually arrived before it counts toward this location's stock.
                </p>
              </div>
              <div className="divide-y divide-stone-100">
                {pendingIncomingTransfers.length === 0 && (
                  <div className="px-4 py-8 text-center">
                    <Inbox size={26} className="mx-auto text-stone-300" />
                    <p className="mt-3 text-sm text-stone-400">Nothing waiting on approval.</p>
                  </div>
                )}
                {pendingIncomingTransfers.map((t) => {
                  const product = products.find((p) => p.id === t.productId);
                  const from = warehouses.find((w) => w.id === t.fromWarehouseId);
                  return (
                    <div key={t.id} className="px-4 py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="text-stone-800">{product?.name}</p>
                        <p className="text-xs text-stone-400">
                          From {from?.name} · {t.qty} {product?.unit} · shipped {t.date}
                        </p>
                      </div>
                      <button
                        onClick={() => approveTransfer(t.id)}
                        className="flex items-center gap-1.5 text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white px-2.5 py-1.5 rounded-md"
                      >
                        <CheckCircle2 size={13} /> Approve
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "claims" && (
            <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-stone-200">
                <p className="text-sm font-medium text-stone-900">
                  Supplier claims — {warehouse.name}
                </p>
                <p className="text-xs text-stone-400 mt-0.5">
                  Generated automatically when a supplier invoice doesn't match what the system recorded on receipt.
                </p>
              </div>
              <div className="divide-y divide-stone-100">
                {warehouseClaims.length === 0 && (
                  <div className="px-4 py-8 text-center">
                    <AlertOctagon size={26} className="mx-auto text-stone-300" />
                    <p className="mt-3 text-sm text-stone-400">No claims for this location.</p>
                  </div>
                )}
                {warehouseClaims.map((c) => (
                  <div key={c.id} className="px-4 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="text-stone-800">
                        {c.poNumber} · {c.supplier}
                      </p>
                      <p className="text-xs text-stone-400 font-mono">
                        {canSeePricing
                          ? `System GHS ${c.systemAmount.toFixed(2)} vs invoice GHS ${c.invoiceAmount.toFixed(2)} · ${c.date}`
                          : `Amount visible to managers · ${c.date}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {canSeePricing && (
                        <span
                          className={`text-xs font-mono font-medium px-2 py-1 rounded-full ${
                            c.difference > 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {c.difference > 0 ? "+" : ""}
                          GHS {c.difference.toFixed(2)}
                        </span>
                      )}
                      {c.status === "open" ? (
                        canSeePricing ? (
                          <button
                            onClick={() => resolveClaim(c.id)}
                            className="text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white px-2.5 py-1.5 rounded-md"
                          >
                            Mark resolved
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-amber-600">Open</span>
                        )
                      ) : (
                        <span className="text-xs font-medium text-stone-400">Resolved</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === "transfers" && (
            <div className="space-y-4">
              {transferMessage && (
                <div className="flex items-start justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-md px-4 py-3">
                  <p>{transferMessage}</p>
                  <button
                    onClick={() => setTransferMessage(null)}
                    className="text-emerald-700 text-xs font-medium shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              <div className="bg-white rounded-lg border border-stone-200 p-4">
                <p className="text-sm font-medium text-stone-900 mb-3">
                  Move stock out of {warehouse.name}
                </p>
                <div className="grid grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">Product</label>
                    <select
                      value={transferForm.productId}
                      onChange={(e) =>
                        setTransferForm((prev) => ({ ...prev, productId: e.target.value }))
                      }
                      className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    >
                      {products.length === 0 && <option value="">No products yet</option>}
                      {products.length > 0 && !transferForm.productId && (
                        <option value="">Select a product</option>
                      )}
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">Destination</label>
                    <select
                      value={effectiveToWarehouseId || ""}
                      onChange={(e) =>
                        setTransferForm((prev) => ({ ...prev, toWarehouseId: e.target.value }))
                      }
                      className="w-full text-sm border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    >
                      {destinationOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-stone-500 mb-1 block">
                      Quantity <span className="text-stone-400">(available: {availableAtSource})</span>
                    </label>
                    <input
                      type="number"
                      value={transferForm.qty}
                      onChange={(e) =>
                        setTransferForm((prev) => ({ ...prev, qty: e.target.value }))
                      }
                      placeholder="0"
                      className="w-full text-sm font-mono border border-stone-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>
                  <button
                    onClick={submitTransfer}
                    disabled={!transferValid}
                    className="flex items-center justify-center gap-1.5 bg-stone-900 hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 text-white text-sm font-medium px-3 py-1.5 rounded-md"
                  >
                    <Repeat size={15} /> Transfer
                  </button>
                </div>
                {transferQtyNum > availableAtSource && (
                  <p className="text-xs text-red-600 mt-2">
                    Only {availableAtSource} {transferProduct?.unit} available at {warehouse.name}.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-lg border border-stone-200">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">Transfer history</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {relevantTransfers.length === 0 && (
                    <p className="px-4 py-6 text-sm text-stone-400">No transfers involving this location yet.</p>
                  )}
                  {relevantTransfers.map((t) => {
                    const product = products.find((p) => p.id === t.productId);
                    const from = warehouses.find((w) => w.id === t.fromWarehouseId);
                    const to = warehouses.find((w) => w.id === t.toWarehouseId);
                    const isOutbound = t.fromWarehouseId === warehouseId;
                    const isPending = t.status === "pending";
                    let label;
                    if (isPending) {
                      label = isOutbound ? `−${t.qty} in transit` : `${t.qty} awaiting your approval`;
                    } else {
                      label = isOutbound ? `−${t.qty} delivered` : `+${t.qty} received`;
                    }
                    return (
                      <div key={t.id} className="px-4 py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="text-stone-800">{product?.name}</p>
                          <p className="text-xs text-stone-400">{from?.name} → {to?.name} · {t.date}</p>
                        </div>
                        <span
                          className={`text-xs font-medium px-2 py-1 rounded-full ${
                            isPending ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === "shrinkage" && (
            <div className="space-y-4">
              {canSeePricing ? (
                <div className="grid grid-cols-3 gap-3">
                  <MetricCard
                    label="Shrinkage value (losses)"
                    value={`GHS ${Math.abs(totalShrinkageLoss).toFixed(2)}`}
                    tone={totalShrinkageLoss < 0 ? "text-red-600" : "text-stone-900"}
                  />
                  <MetricCard label="Overage value (found stock)" value={`GHS ${totalOverageValue.toFixed(2)}`} />
                  <MetricCard label="Variance lines" value={shrinkageEntries.length} />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  <MetricCard label="Variance lines" value={shrinkageEntries.length} />
                </div>
              )}

              <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200">
                  <p className="text-sm font-medium text-stone-900">
                    Shrinkage report — {warehouse.name}
                  </p>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {canSeePricing
                      ? "Every count variance, valued at cost price. Negative quantity = shrinkage (loss); positive = overage."
                      : "Every count variance for this location. Cost impact is visible to managers only."}
                  </p>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-xs text-stone-500 uppercase tracking-wide">
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Product</th>
                      <th className="px-4 py-2.5 font-medium text-right">Variance qty</th>
                      {canSeePricing && <th className="px-4 py-2.5 font-medium text-right">Cost price</th>}
                      {canSeePricing && <th className="px-4 py-2.5 font-medium text-right">Value</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {shrinkageEntries.length === 0 && (
                      <tr>
                        <td colSpan={canSeePricing ? 5 : 3} className="px-4 py-8 text-center text-sm text-stone-400">
                          No count variances recorded for this location yet.
                        </td>
                      </tr>
                    )}
                    {shrinkageEntries.map((e, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2 text-stone-500">{e.date}</td>
                        <td className="px-4 py-2 text-stone-800">{e.product?.name}</td>
                        <td className={`px-4 py-2 text-right font-mono ${e.varianceQty < 0 ? "text-red-600" : "text-emerald-600"}`}>
                          {e.varianceQty > 0 ? `+${e.varianceQty}` : e.varianceQty}
                        </td>
                        {canSeePricing && (
                          <td className="px-4 py-2 text-right font-mono text-stone-500">
                            GHS {e.costPrice.toFixed(2)}
                          </td>
                        )}
                        {canSeePricing && (
                          <td className={`px-4 py-2 text-right font-mono ${e.value < 0 ? "text-red-600" : "text-emerald-600"}`}>
                            {e.value > 0 ? "+" : ""}
                            GHS {e.value.toFixed(2)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {view === "reports" && (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-3">
                <MetricCard label="Counts recorded" value={warehouseSessions.length} />
                <MetricCard label="POs received" value={warehousePOs.filter((po) => po.status === "received").length} />
                <MetricCard label="Transfers completed" value={relevantTransfers.filter((t) => t.status === "completed").length} />
                <MetricCard
                  label="Open claims"
                  value={openClaimsCount}
                  tone={openClaimsCount > 0 ? "text-red-600" : "text-stone-900"}
                />
              </div>

              <div className="bg-white rounded-lg border border-stone-200">
                <div className="px-4 py-3 border-b border-stone-200 flex items-center gap-2">
                  <History size={15} className="text-stone-400" />
                  <p className="text-sm font-medium text-stone-900">Count history — {warehouse.name}</p>
                </div>
                <div className="divide-y divide-stone-100">
                  {warehouseSessions.length === 0 && (
                    <p className="px-4 py-6 text-sm text-stone-400">No history yet for this location.</p>
                  )}
                  {warehouseSessions.map((s) => (
                    <div key={s.id} className="px-4 py-3">
                      <p className="text-sm font-medium text-stone-800">{s.date}</p>
                      <div className="mt-2 space-y-1">
                        {s.items.map((it) => {
                          const product = products.find((p) => p.id === it.productId);
                          const variance = it.countedQty - it.systemQty;
                          return (
                            <div key={it.productId} className="flex items-center justify-between text-xs">
                              <span className="text-stone-500">{product?.name}</span>
                              <span className="font-mono text-stone-500">
                                {it.systemQty} → {it.countedQty}{" "}
                                <span className={variance === 0 ? "text-stone-400" : variance > 0 ? "text-emerald-600" : "text-red-600"}>
                                  ({variance > 0 ? `+${variance}` : variance})
                                </span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </>
  );
}
