---
title: "2024 年的 React 笔记：Compiler、Hooks 和类型"
pubDatetime: "2024-05-09T01:46:26+08:00"
description: "编译器能省掉哪些手写优化？Hooks 为什么要按顺序调用？再看几个用 TypeScript 检查组件参数的例子。"
slug: "ji-zhu-jin-hua-de-san-chong-zou-2024-nian-react-he-xin-neng-li-shen-du-pou-xi"
legacyPath: "/2024/05/09/ji-zhu-jin-hua-de-san-chong-zou-2024-nian-react-he-xin-neng-li-shen-du-pou-xi/"
tags: ["Hooks", "TypeScript", "前端"]
categories: ["前端", "React"]
topic: "frontend"
note: "早期笔记基于 React 19 测试阶段的公开资料。React 19 稳定版于 2024 年 12 月发布。"
recordedOn: "2026-03-18"
retrospective: true
---

React 19 稳定版发布前后，我最想知道的是，原来写在组件里的缓存逻辑，有多少能交给 React Compiler？

## React Compiler 能省掉哪些代码

父组件重新渲染时，子组件也可能跟着再算一遍。过去我会手动缓存一些计算结果。Compiler 可以通过静态分析，找出一部分能复用的值。对照下面两段写法看，区别在这里。

```jsx
// 没有Compiler的时候，咱们得手动优化
const MemoizedComponent = React.memo(function MyComponent({ data }) {
  return <div>{data.name}</div>;
});

// 使用Compiler后，React会自动帮你做memoization
function MyComponent({ data }) {
  // Compiler会分析这个组件，自动忽略不必要的重渲染
  return <div>{data.name}</div>;
}
```

有些组件我仍然会用 `React.memo` 或 `useMemo`。具体有没有必要，先看 Profiler 里哪一段花的时间多。

### 让输入框先响应

表格有几千行时，每敲一个字都要重新筛选。输入框里的文字得马上变，表格晚一点刷新倒没关系。

```jsx
import { useTransition, useState } from 'react';

function SearchableTable({ data }) {
  const [query, setQuery] = useState('');
  const [filteredData, setFilteredData] = useState(data);

  // useTransition: 让搜索在后台进行，不阻塞UI
  const [isPending, startTransition] = useTransition();

  function handleChange(e) {
    const value = e.target.value;
    // 紧急更新：输入框立即响应
    setQuery(value);
    // 非紧急更新：搜索结果稍后更新
    startTransition(() => {
      setFilteredData(data.filter(item =>
        item.name.includes(value)
      ));
    });
  }

  return (
    <div>
      <input value={query} onChange={handleChange} />
      {isPending && <LoadingSpinner />}
      <Table data={filteredData} />
    </div>
  );
}
```

这里用 `useTransition` 把列表更新和输入框更新分开。继续打字时，React 可以先处理新的输入。

### 博客详情页的数据放在哪儿查

一页文章要查正文、作者和相关推荐。可以让浏览器分三次请求，也可以写个接口一次返回。换成服务端组件，组件本身就能在服务端取数据。

```tsx
// Server Component - 只在服务端运行
async function BlogPost({ slug }) {
  // 直接在服务端查询数据库，不需要API调用
  const post = await db.posts.findOne({ slug });
  const author = await db.users.findOne({ id: post.authorId });

  return (
    <article>
      <h1>{post.title}</h1>
      <AuthorInfo name={author.name} avatar={author.avatar} />
      <Content content={post.content} />
    </article>
  );
}

// Client Component - 客户端交互组件
'use client';
function LikeButton({ postId }) {
  const [liked, setLiked] = useState(false);

  return (
    <button onClick={() => setLiked(!liked)}>
      {liked ? '❤️' : '🤍'}
    </button>
  );
}
```

取数据的代码留在服务端，浏览器要加载的 JavaScript 就少了。首屏能快多少，还得看这些查询要等多久。

**开发者常见疑问：**

- Q: 如何判断组件是否需要优化？
  A: 打开React Profiler，记录一次渲染过程，看看哪些组件Render耗时最长、渲染次数最多。一般优先优化那些“渲染频繁”且“渲染耗时”的组件。

- Q: 并发渲染会不会引入副作用？
  A: 确实需要注意。并发渲染下，一个渲染任务可能会被中断，然后开始另一个。这时候如果副作用不是幂等的，可能会出问题。所以最好确保副作用是“干净”的，或者使用useEffect来管理。

---

## 把状态和副作用放回组件里

以前要在多个组件里复用状态逻辑，我会想到 Render Props 或高阶组件。下面用同一个例子，看看把状态放进函数组件后，哪些代码可以省掉。

```jsx
// 没有Hooks的年代，类组件是这样的
class Counter extends React.Component {
  constructor(props) {
    super(props);
    this.state = { count: 0 };
  }

  render() {
    return (
      <div>
        <p>Count: {this.state.count}</p>
        <button onClick={() => this.setState({ count: this.state.count + 1 })}>
          Increment
        </button>
      </div>
    );
  }
}

// 有Hooks之后，函数组件也能“记住”状态
function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>
        Increment
      </button>
    </div>
  );
}
```

### useState 的连续更新

同一个回调里连续更新状态时，要留意每次读到的值。

```jsx
// 基础用法
const [count, setCount] = useState(0);

// 函数式更新 - 当新状态依赖旧状态时用这个更安全
setCount(prevCount => prevCount + 1);

// 惰性初始化 - 只有组件首次渲染时执行
const [data, setData] = useState(() => {
  const cached = localStorage.getItem('data');
  return cached ? JSON.parse(cached) : defaultValue;
});
```

### useEffect 为什么反复执行

这里要留意依赖的粒度。`[data]` 比较对象引用，`[data.name]` 比较名字。父组件每次都传新对象时，即使名字没变，第一种写法也会重复执行。下面注释里说的死循环还需要额外条件，单凭这段代码不能断定会发生。

```jsx
// ❌ 错误示例：每次渲染都会触发effect，形成死循环
function Component({ data }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    setValue(data.name); // 每次data变化都执行，设置value后又触发重渲染...
  }, [data]);

  return <div>{value}</div>;
}

// ✅ 正确示例：根据实际需求选择合适的依赖
function Component({ data }) {
  const [value, setValue] = useState('');

  // 只需要在data变化时同步value
  useEffect(() => {
    setValue(data.name);
  }, [data.name]); // 只依赖具体的值，而不是整个data对象

  return <div>{value}</div>;
}

// 或者，更好的方式：直接使用memoized值
function Component({ data }) {
  // 如果只需要展示，不一定需要state
  const displayValue = data?.name ?? '';

  return <div>{displayValue}</div>;
}
```

### 用 useContext 读共享数据

```tsx
// 创建一个Context
const ThemeContext = React.createContext('light');

// Provider包裹组件树
function App() {
  const [theme, setTheme] = useState('dark');

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <MyComponent />
    </ThemeContext.Provider>
  );
}

// 任意层级组件都可以消费
function MyComponent() {
  const { theme, setTheme } = useContext(ThemeContext);

  return (
    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
      Current: {theme}
    </button>
  );
}
```

### 把几处相同的逻辑提成自定义 Hook

```tsx
// 一个实用的自定义Hook：监听窗口大小
function useWindowSize() {
  const [size, setSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });

  useEffect(() => {
    const handleResize = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return size;
}

// 使用起来超级简单
function ResponsiveComponent() {
  const { width, height } = useWindowSize();

  return (
    <div>
      Window size: {width} x {height}
    </div>
  );
}
```

**开发者常见疑问：**

- Q: useEffect和useLayoutEffect有什么区别？
  A: 要在浏览器绘制前测量 DOM 并调整布局，用 `useLayoutEffect`。普通同步任务通常用 `useEffect`。如果更新由点击等交互引起，后者也可能在绘制前执行。见 [React 对执行时机的说明](https://react.dev/reference/react/useEffect#caveats)。

- Q: 自定义Hook怎么取名字？
  A: 惯例是名字以"use"开头，这样React才能正确识别它是一个Hook。其他的就和普通函数命名一样了，尽量做到“见名知意”。

---

## 用 TypeScript 写组件接口

### 一个按钮接受哪些参数

调用按钮组件时，哪些参数必填、点击回调接收什么值，直接看 Props 类型就知道。

```tsx
// 定义一个Button组件，清晰明了地说明它需要什么
interface ButtonProps {
  /** 按钮文字 */
  label: string;
  /** 点击回调 */
  onClick: () => void;
  /** 是否禁用 */
  disabled?: boolean;
  /** 按钮变体 */
  variant?: 'primary' | 'secondary' | 'danger';
}

// 函数组件声明
const Button: React.FC<ButtonProps> = ({
  label,
  onClick,
  disabled = false,
  variant = 'primary'
}) => {
  return (
    <button
      className={`btn btn-${variant}`}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
};

// 使用时，IDE会提示你缺少哪些props
// <Button /> // ❌ 报错：缺少必需的属性 label 和 onClick
// <Button label="Click me" onClick={() => {}} /> // ✅ 正常
```

### 给 State 标类型

```tsx
// 简单的数字状态
const [count, setCount] = useState<number>(0);

// 复杂对象状态 - 定义清晰的接口
interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

const [user, setUser] = useState<User | null>(null);

// 数组状态
const [items, setItems] = useState<Item[]>([]);
```

### 用泛型复用组件和 Hook

```tsx
// 一个泛型的列表组件
interface ListProps<T> {
  items: T[];
  renderItem: (item: T) => React.ReactNode;
  keyExtractor: (item: T) => string;
}

function List<T>({ items, renderItem, keyExtractor }: ListProps<T>) {
  return (
    <ul>
      {items.map(item => (
        <li key={keyExtractor(item)}>
          {renderItem(item)}
        </li>
      ))}
    </ul>
  );
}

// 使用时指定具体类型
interface User {
  name: string;
  email: string;
}

function UserList({ users }: { users: User[] }) {
  return (
    <List
      items={users}
      keyExtractor={user => user.email}
      renderItem={user => <div>{user.name}</div>}
    />
  );
}
```

**开发者常见疑问：**

- Q: 如何为第三方库补充类型声明？
  A: 一般有几种方式：
  1. 优先找 `@types/xxx` 包，大多数流行库都有
  2. 如果没有，可以自己在项目里写 `.d.ts` 文件
  3. 如果只是临时用，可以用 `as any` 临时绕过（不推荐）

- 组件参数和状态的类型怎么写？

  对外的 Props 我会显式声明，组件内部能推断出来的值就交给 TypeScript。用 `any` 绕过报错时，也就失去了这部分检查。

## 继续查阅

- [React Compiler](https://react.dev/learn/react-compiler)
- [Hooks 参考](https://react.dev/reference/react/hooks)
- [Server Components](https://react.dev/reference/rsc/server-components)
- [Profiler](https://react.dev/reference/react/Profiler)
- [TypeScript 泛型](https://www.typescriptlang.org/docs/handbook/2/generics.html)
