---
title: 首页
description: Akasha 知识库——按领域组织的个人技术知识库。万知如星，以图相连。
hide:
  - toc
---

<div class="ak-home">

<section class="ak-hero" aria-labelledby="ak-title">
  <div class="ak-hero__copy">
    <p class="ak-kicker">PLATE I · AKASHIC KNOWLEDGE ATLAS</p>
    <h1 class="ak-title" id="ak-title">AKASHA<span>阿卡夏知识库</span></h1>
    <p class="ak-tagline">万知如星，以图相连</p>
    <p class="ak-lede">按领域组织的个人技术知识库。内容以 Markdown 维护，覆盖人工智能、数据库、后端、前端、架构、算法、运维与业务。</p>
    <div class="ak-actions">
      <a class="ak-btn ak-btn--primary" href="backend/java-senior-map/">进入技能地图</a>
      <button class="ak-btn ak-btn--ghost" type="button" data-ak-search>搜索知识库 <kbd>/</kbd></button>
    </div>
  </div>
  <div class="ak-hero__art">
    <img src="assets/images/akasha-chart.svg" alt="" width="420" height="420" decoding="async">
  </div>
</section>

<section class="ak-skilltree-section" aria-labelledby="ak-skilltree-title">
  <div class="ak-section__head">
    <h2 class="ak-section__title" id="ak-skilltree-title">点亮技能树</h2>
    <div class="ak-section__tools">
      <span class="ak-section__note" data-ak-skilltree-summary>资深 Java 开发工程师 · 九个能力域</span>
      <button type="button" class="ak-skilltree__replay" data-ak-skilltree-replay hidden>重新点亮</button>
    </div>
  </div>
  <div class="ak-skilltree" data-ak-skilltree
       data-src="assets/data/java-skill-tree.json"
       data-map="backend/java-senior-map/">
    <noscript>
      <p class="ak-skilltree__fallback">技能树需要 JavaScript 渲染，<a href="backend/java-senior-map/">查看文字版地图 →</a></p>
    </noscript>
    <p class="ak-skilltree__fallback">正在加载技能树……<a href="backend/java-senior-map/">先看文字版地图 →</a></p>
  </div>
</section>

<section class="ak-section" aria-labelledby="ak-read">
  <div class="ak-section__head">
    <h2 class="ak-section__title" id="ak-read">精选阅读</h2>
    <span class="ak-section__note">精选 6 篇</span>
  </div>
  <div class="ak-grid">
    <article class="ak-card">
      <p class="ak-card__meta">后端 · 地图</p>
      <h3 class="ak-card__title"><a href="backend/java-senior-map/">资深 Java 开发工程师地图</a></h3>
      <p class="ak-card__desc">九个能力域、105 个知识点，每个知识点附一句资深达标线与一篇独立笔记。</p>
      <p class="ak-card__more">查看地图 →</p>
    </article>
    <article class="ak-card">
      <p class="ak-card__meta">后端 · Java 集合</p>
      <h3 class="ak-card__title"><a href="backend/java/java-collections/hashmap-principles/">HashMap 原理（JDK8）</a></h3>
      <p class="ak-card__desc">数组 + 链表 + 红黑树：哈希扰动、树化阈值与扩容拆分的取舍，以及线上并发踩坑。</p>
      <p class="ak-card__more">阅读笔记 →</p>
    </article>
    <article class="ak-card">
      <p class="ak-card__meta">后端 · Java 并发</p>
      <h3 class="ak-card__title"><a href="backend/java/java-concurrency/aqs/">AQS</a></h3>
      <p class="ak-card__desc">state、CLH 等待队列与独占/共享模式，从源码理解 ReentrantLock、Semaphore、CountDownLatch。</p>
      <p class="ak-card__more">阅读笔记 →</p>
    </article>
    <article class="ak-card">
      <p class="ak-card__meta">后端 · MySQL</p>
      <h3 class="ak-card__title"><a href="backend/java/mysql/isolation-mvcc/">事务隔离级别、MVCC、幻读</a></h3>
      <p class="ak-card__desc">版本链与 Read View 如何决定可见性，快照读与当前读如何共同处理幻读。</p>
      <p class="ak-card__more">阅读笔记 →</p>
    </article>
    <article class="ak-card">
      <p class="ak-card__meta">后端 · Redis</p>
      <h3 class="ak-card__title"><a href="backend/java/redis/cache-penetration-breakdown-avalanche/">缓存穿透 / 击穿 / 雪崩 + 缓存一致性</a></h3>
      <p class="ak-card__desc">三类缓存故障的拦截与重建方案，数据库与缓存一致性模式的取舍。</p>
      <p class="ak-card__more">阅读笔记 →</p>
    </article>
    <article class="ak-card">
      <p class="ak-card__meta">后端 · 系统设计与场景</p>
      <h3 class="ak-card__title"><a href="backend/java/system-design/seckill-design/">秒杀系统设计</a></h3>
      <p class="ak-card__desc">分层削峰、库存预热、Redis Lua 原子扣减、异步下单与幂等兜底的全链路方案。</p>
      <p class="ak-card__more">阅读笔记 →</p>
    </article>
  </div>
</section>

<section class="ak-section" aria-labelledby="ak-domains">
  <div class="ak-section__head">
    <h2 class="ak-section__title" id="ak-domains">领域地图</h2>
    <span class="ak-section__note">3 / 8 已有内容</span>
  </div>
  <div class="ak-domains">
    <a class="ak-domain ak-domain--ready" href="ai/">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>人工智能</p>
      <p class="ak-domain__status">已有内容 · 2 篇</p>
    </a>
    <a class="ak-domain ak-domain--ready" href="database/">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>数据库</p>
      <p class="ak-domain__status">已有内容 · 1 篇</p>
    </a>
    <div class="ak-domain ak-domain--todo">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>前端</p>
      <p class="ak-domain__status">待建设</p>
    </div>
    <a class="ak-domain ak-domain--ready" href="backend/">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>后端</p>
      <p class="ak-domain__status">已有内容 · 106 篇</p>
    </a>
    <div class="ak-domain ak-domain--todo">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>业务</p>
      <p class="ak-domain__status">待建设</p>
    </div>
    <div class="ak-domain ak-domain--todo">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>运维</p>
      <p class="ak-domain__status">待建设</p>
    </div>
    <div class="ak-domain ak-domain--todo">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>架构</p>
      <p class="ak-domain__status">待建设</p>
    </div>
    <div class="ak-domain ak-domain--todo">
      <p class="ak-domain__name"><span class="ak-domain__mark" aria-hidden="true"></span>算法</p>
      <p class="ak-domain__status">待建设</p>
    </div>
  </div>
</section>

</div>
