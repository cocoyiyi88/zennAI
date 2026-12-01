'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { allStories, StoryCard } from '../components/StoryCatalog';
import styles from './Search.module.css';

function SearchResults() {
  const params = useSearchParams();
  const query = params.get('q')?.trim() ?? '';
  const normalized = query.toLocaleLowerCase();
  const results = normalized
    ? allStories.filter((story) => `${story.title} ${story.description}`.toLocaleLowerCase().includes(normalized))
    : [];

  return <main className={`width content ${styles.searchPage}`}>
    <h1>Search stories</h1>
    <form className={styles.searchForm} action="/search" role="search">
      <label className="visually-hidden" htmlFor="story-search">Search stories</label>
      <input id="story-search" name="q" defaultValue={query} placeholder="Search stories..."/>
      <button className="primary" type="submit">Search</button>
    </form>
    {query ? <p className={styles.resultLabel}>Results for “{query}”</p> : <p className={styles.resultLabel}>Type a story title or detail in the search box.</p>}
    {query && results.length > 0 ? <div className={styles.results}>{results.map((story) => <StoryCard key={story.title} story={story}/>)}</div>
      : query ? <p className={styles.empty}>No stories found. Try another search.</p> : null}
  </main>;
}

export default function SearchPage() {
  return <Suspense fallback={<main className={`width content ${styles.searchPage}`}><h1>Search stories</h1></main>}><SearchResults/></Suspense>;
}
