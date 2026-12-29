import { createContext, useContext, useMemo, useReducer } from 'react';
import { getDict } from '../i18n.js';

const OrderContext = createContext(null);

export const SCREENS = {
  WELCOME: 'welcome',
  MENU: 'menu',
  ITEM: 'item',
  CART: 'cart',
  NAME_TABLE: 'nameTable',
  PAYMENT: 'payment',
  CONFIRMATION: 'confirmation',
};

const initialState = {
  lang: 'ht',
  screen: SCREENS.WELCOME,
  orderType: null, // 'sou_plas' | 'pou_pote_ale'
  cart: [],
  selectedItemId: null,
  menuCat: null,
  customerName: '',
  tableDigits: '',
  result: null,
  customer: null,
};

function lineKey(itemId, selections, note) {
  return [itemId, JSON.stringify(selections || {}), (note || '').trim().toLowerCase()].join('|');
}

function reducer(state, action) {
  switch (action.type) {
    case 'setLang':
      return { ...state, lang: action.lang };
    case 'go':
      return { ...state, screen: action.screen };
    case 'start':
      return { ...initialState, lang: state.lang, customer: state.customer, customerName: state.customer?.name?.slice(0, 20) || '', orderType: action.orderType, screen: SCREENS.MENU };
    case 'setOrderType':
      return { ...state, orderType: action.orderType };
    case 'setCat':
      return { ...state, menuCat: action.catId };
    case 'openItem':
      return { ...state, selectedItemId: action.itemId, screen: SCREENS.ITEM };
    case 'addLine': {
      const key = lineKey(action.line.itemId, action.line.selections, action.line.note);
      const existing = state.cart.find((l) => l.key === key);
      const cart = existing
        ? state.cart.map((l) => (l.key === key ? { ...l, qty: l.qty + action.line.qty } : l))
        : [...state.cart, { ...action.line, key }];
      return { ...state, cart, selectedItemId: null, screen: SCREENS.MENU };
    }
    case 'changeQty': {
      const cart = state.cart
        .map((l) => (l.key === action.key ? { ...l, qty: l.qty + action.delta } : l))
        .filter((l) => l.qty > 0);
      return { ...state, cart };
    }
    case 'setName':
      return { ...state, customerName: action.value.toUpperCase().slice(0, 20) };
    case 'setTableDigits':
      return { ...state, tableDigits: action.value.replace(/\D/g, '').slice(0, 2) };
    case 'finish':
      return { ...state, result: action.result, screen: SCREENS.CONFIRMATION };
    case 'setCustomer':
      return { ...state, customer: action.customer };
    case 'reset':
      return { ...initialState, lang: 'ht' };
    default:
      return state;
  }
}

export function OrderProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const value = useMemo(() => {
    const t = getDict(state.lang);
    const itemCount = state.cart.reduce((s, l) => s + l.qty, 0);
    const subtotal = state.cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    return {
      state,
      t,
      itemCount,
      subtotal,
      total: subtotal, // pa gen frè livrezon sou kiosk la
      actions: {
        setLang: (lang) => dispatch({ type: 'setLang', lang }),
        go: (screen) => dispatch({ type: 'go', screen }),
        start: (orderType) => dispatch({ type: 'start', orderType }),
        setOrderType: (orderType) => dispatch({ type: 'setOrderType', orderType }),
        setCat: (catId) => dispatch({ type: 'setCat', catId }),
        openItem: (itemId) => dispatch({ type: 'openItem', itemId }),
        addLine: (line) => dispatch({ type: 'addLine', line }),
        changeQty: (key, delta) => dispatch({ type: 'changeQty', key, delta }),
        setName: (value) => dispatch({ type: 'setName', value }),
        setTableDigits: (value) => dispatch({ type: 'setTableDigits', value }),
        finish: (result) => dispatch({ type: 'finish', result }),
        reset: () => dispatch({ type: 'reset' }),
        setCustomer: (customer) => dispatch({ type: 'setCustomer', customer }),
      },
    };
  }, [state]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error('useOrder dwe itilize anndan OrderProvider');
  return ctx;
}
