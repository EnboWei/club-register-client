<script>
import { load, photo } from './requests.js';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const pounds = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export default {
  data() {
    return {
      weekdays, catalogue: [], visible: [], instructors: [], selections: [], keyword: '', instructor: '', day: '', sort: 'time', descending: false,
      view: 'timetable', waiting: true, failed: '', basketError: '', contactName: '', contactNumber: '', placing: false, complete: false,
      timer: 0, filterRequest: null, pending: null,
    };
  },
  computed: {
    schedule() {
      const rows = this.visible.filter((lesson) => !this.day || this.day === lesson.day);
      return rows.sort((a, b) => {
        if (this.sort === 'time') return weekdays.indexOf(a.day) - weekdays.indexOf(b.day) || a.time.localeCompare(b.time);
        const left = this.sort === 'space' ? this.places(a) : a[this.sort];
        const right = this.sort === 'space' ? this.places(b) : b[this.sort];
        const order = typeof left === 'number' ? left - right : left.localeCompare(right);
        return order * (this.descending ? -1 : 1) || a.topic.localeCompare(b.topic);
      });
    },
    basket() {
      return this.selections.map(({ code, seats }) => ({ lesson: this.catalogue.find((lesson) => lesson._id === code), seats }));
    },
    itemCount() { return this.selections.reduce((total, row) => total + row.seats, 0); },
    total() { return this.basket.reduce((sum, { lesson, seats }) => sum + lesson.price * seats, 0); },
    nameOK() { return /^\p{L}{1,80}$/u.test(this.contactName.trim()); },
    phoneOK() { return /^\d{1,20}$/.test(this.contactNumber); },
    canBook() { return this.basket.length > 0 && this.basket.every((row) => row.seats <= row.lesson.space) && this.nameOK && this.phoneOK && !this.placing; },
  },
  watch: {
    keyword() { this.deferSearch(); },
    instructor() { this.deferSearch(); },
    sort() { this.descending = false; },
  },
  mounted() {
    this.reload();
    load('/teachers').then((names) => { this.instructors = names; }).catch(() => {});
  },
  beforeUnmount() { this.filterRequest?.abort(); clearTimeout(this.timer); },
  methods: {
    photo, money: (amount) => pounds.format(amount),
    teacherName(id) {
      const person = this.instructors.find((teacher) => teacher._id === id);
      return person ? `${person.firstName} ${person.lastName}` : '';
    },
    places(lesson) {
      const row = this.selections.find((entry) => entry.code === lesson._id);
      return Math.max(0, lesson.space - (row?.seats || 0));
    },
    add(lesson) {
      if (this.places(lesson) === 0) return;
      const selected = this.selections.find((row) => row.code === lesson._id);
      if (selected) selected.seats += 1;
      else this.selections.push({ code: lesson._id, seats: 1 });
      this.complete = false;
    },
    remove(index) {
      if (this.selections[index].seats === 1) this.selections.splice(index, 1);
      else this.selections[index].seats -= 1;
      this.basketError = '';
    },
    async open(view) {
      this.view = view;
      await this.$nextTick();
      this.$refs.heading?.focus();
    },
    async reload() {
      try {
        const lessons = await load('/lessons');
        this.catalogue = lessons;
        await this.search(lessons);
      } catch {
        this.failed = 'The timetable could not load.';
        this.waiting = false;
      }
    },
    deferSearch() {
      clearTimeout(this.timer);
      this.filterRequest?.abort();
      this.filterRequest = null;
      this.waiting = true;
      this.timer = setTimeout(() => this.search(), 200);
    },
    async search(initialRows) {
      this.filterRequest?.abort();
      const request = new AbortController();
      this.filterRequest = request;
      this.failed = '';
      this.waiting = true;
      const query = new URLSearchParams();
      if (this.keyword.trim()) query.set('keyword', this.keyword.trim());
      if (this.instructor) query.set('instructor', this.instructor);
      try {
        const rows = query.size || !initialRows ? await load(`/lessons${query.size ? `?${query}` : ''}`, 'GET', undefined, request.signal) : initialRows;
        for (const row of rows) {
          const index = this.catalogue.findIndex((lesson) => lesson._id === row._id);
          if (index === -1) this.catalogue.push(row);
          else this.catalogue[index] = row;
        }
        this.visible = rows;
      } catch (error) {
        if (error.name !== 'AbortError') this.failed = 'The timetable could not load.';
      } finally {
        if (request === this.filterRequest) this.waiting = false;
      }
    },
    async submit() {
      if (!this.canBook) return;
      this.placing = true;
      this.basketError = '';
      const input = { name: this.contactName.trim(), phone: this.contactNumber, lines: this.selections.map(({ code, seats }) => ({ code, seats })) };
      const signature = JSON.stringify(input);
      if (this.pending?.signature !== signature) this.pending = { signature, reference: crypto.randomUUID() };
      try {
        const order = await load('/orders', 'POST', { ...input, reference: this.pending.reference });
        if (order.state !== 'booked') {
          for (const { lesson, seats } of this.basket) {
            await load(`/lessons/${encodeURIComponent(lesson._id)}`, 'PUT', { reference: order.reference, space: Math.max(0, lesson.space - seats) });
          }
        }
        this.complete = true;
        this.selections = [];
        this.contactName = '';
        this.contactNumber = '';
        this.pending = null;
        await this.reload();
      } catch (error) {
        if ([404, 409].includes(error.status)) { this.pending = null; await this.reload(); }
        this.basketError = error.status ? error.message : 'Could not connect. Try again.';
      } finally {
        this.placing = false;
      }
    },
  },
};
</script>

<template>
  <header class="topbar">
    <div class="frame head-row">
      <a href="#timetable" @click.prevent="!placing && open('timetable')">Club Register</a>
      <button :disabled="placing || (view === 'timetable' && itemCount === 0)" @click="open(view === 'timetable' ? 'basket' : 'timetable')">
        {{ view === 'timetable' ? `Basket (${itemCount})` : '← Timetable' }}
      </button>
    </div>
  </header>
  <main class="frame">
    <section v-if="view === 'timetable'">
      <h1 ref="heading" tabindex="-1">Weekly timetable</h1>
      <div class="controls">
        <label class="keyword">Search<input v-model="keyword" type="search" maxlength="80"></label>
        <label>Teacher<select v-model="instructor"><option value="">All</option><option v-for="teacher in instructors" :key="teacher._id" :value="teacher._id">{{ teacher.firstName }} {{ teacher.lastName }}</option></select></label>
        <label>Sort<select v-model="sort"><option value="time">Day and time</option><option value="topic">Subject</option><option value="location">Location</option><option value="price">Price</option><option value="space">Places</option></select></label>
        <button class="direction" :disabled="sort === 'time'" @click="descending = !descending">{{ descending ? '↓ Descending' : '↑ Ascending' }}</button>
      </div>
      <nav class="days" aria-label="Filter by day">
        <button v-for="item in ['', ...weekdays]" :key="item" :aria-pressed="day === item" @click="day = item">{{ item || 'All days' }}</button>
      </nav>
      <p v-if="waiting" role="status">Loading…</p>
      <p v-else-if="failed" role="alert">{{ failed }} <button class="link" @click="reload">Retry</button></p>
      <p v-else-if="!schedule.length" role="status">No activities found.</p>
      <table v-else>
        <thead><tr><th scope="col">Day and time</th><th scope="col">Activity</th><th scope="col">Location</th><th scope="col">Price</th><th scope="col">Places</th><th scope="col"><span class="sr-only">Book</span></th></tr></thead>
        <tbody>
          <tr v-for="lesson in schedule" :key="lesson._id">
            <td class="when"><strong>{{ lesson.day }}</strong><span>{{ lesson.time }}</span></td>
            <th scope="row" class="activity"><div><img :src="photo(lesson.photo)" alt="" width="68" height="46"><div>{{ lesson.topic }}<span>{{ teacherName(lesson.teacher) }}</span></div></div></th>
            <td class="venue">{{ lesson.location }}</td>
            <td class="amount">{{ money(lesson.price) }}</td>
            <td class="places" :class="{ full: places(lesson) === 0 }">{{ places(lesson) }}<span>{{ places(lesson) === 1 ? ' place' : ' places' }}</span></td>
            <td class="action"><button class="book" :disabled="places(lesson) === 0" :aria-label="`Add ${lesson.topic} to basket`" @click="add(lesson)">Add</button></td>
          </tr>
        </tbody>
      </table>
    </section>
    <section v-else class="order">
      <h1 ref="heading" tabindex="-1">Basket</h1>
      <p v-if="complete" class="confirmed" role="status">Booking confirmed.</p>
      <p v-else-if="!basket.length">Basket is empty.</p>
      <div v-else class="checkout-layout">
        <div class="basket-list">
          <article v-for="({ lesson, seats }, index) in basket" :key="lesson._id">
            <img :src="photo(lesson.photo)" alt="" width="80" height="55">
            <div><h2>{{ lesson.topic }}</h2><p>{{ lesson.day }} {{ lesson.time }} · {{ seats }} {{ seats === 1 ? 'place' : 'places' }}</p><p v-if="seats > lesson.space" class="field-error">Only {{ lesson.space }} available.</p></div>
            <div class="line-price"><strong>{{ money(lesson.price * seats) }}</strong><button class="link" :disabled="placing" :aria-label="`Remove one place for ${lesson.topic}`" @click="remove(index)">Remove one</button></div>
          </article>
        </div>
        <form @submit.prevent="submit">
          <label>Name<input v-model="contactName" maxlength="80" autocomplete="given-name" :disabled="placing"></label>
          <p v-if="contactName && !nameOK" class="field-error">Letters only.</p>
          <label>Phone<input v-model="contactNumber" maxlength="20" type="tel" inputmode="numeric" autocomplete="tel" :disabled="placing"></label>
          <p v-if="contactNumber && !phoneOK" class="field-error">Digits only.</p>
          <p class="total"><span>Total</span><strong>{{ money(total) }}</strong></p>
          <p v-if="basketError" class="field-error" role="alert">{{ basketError }}</p>
          <button class="book" :disabled="!canBook">{{ placing ? 'Booking…' : 'Confirm booking' }}</button>
        </form>
      </div>
    </section>
  </main>
</template>
