'use client';

import { Suspense, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { allStories, filterStoriesByPreference, StoryCard, toDynamicStories } from '../components/StoryCatalog';
import { fetchDynamicCatalogStories, useDynamicCatalogStories } from '../lib/catalogSync';
import { localizeStoryDescription, ui, useAppLanguage } from '../lib/i18n';
import { useAiSettings } from '../lib/storyEngine';
import styles from './Search.module.css';

function SearchResults() {
  const lang = useAppLanguage();
  const settings = useAiSettings();
  const params = useSearchParams();
  const dynamicRows = useDynamicCatalogStories();

  useEffect(() => {
    void fetchDynamicCatalogStories();
  }, []);

  const combinedStories = useMemo(() => {
    const dyn = toDynamicStories(dynamicRows, lang, settings.storyPreference);
    const staticFiltered = filterStoriesByPreference(allStories, settings.storyPreference);
    if (dyn.length === 0) return staticFiltered;
    const seen = new Set(dyn.map((d) => d.title));
    return [...dyn, ...staticFiltered.filter((s) => !seen.has(s.title))];
  }, [dynamicRows, lang, settings.storyPreference]);

  const query = params.get('q')?.trim() ?? '';
  const normalized = query.toLocaleLowerCase();
  const results = normalized
    ? combinedStories.filter((story) => {
        const desc = localizeStoryDescription(story.title, story.description, lang);
        return `${story.title} ${desc} ${(story.tags ?? []).join(' ')}`.toLocaleLowerCase().includes(normalized);
      })
    : [];

  return <main className={`width content ${styles.searchPage}`}>
    <h1>{ui(lang, 'searchStoriesHeading')}</h1>
    <form className={styles.searchForm} action="/search" role="search">
      <label className="visually-hidden" htmlFor="story-search">{ui(lang, 'searchStoriesHeading')}</label>
      <input id="story-search" name="q" defaultValue={query} placeholder={ui(lang, 'searchPlaceholder')}/>
      <button className="primary" type="submit">{ui(lang, 'searchLabel')}</button>
    </form>
    {query ? <p className={styles.resultLabel}>{ui(lang, 'searchResultsFor')} &ldquo;{query}&rdquo;</p> : <p className={styles.resultLabel}>{ui(lang, 'searchTypePrompt')}</p>}
    {query && results.length > 0 ? <div className={styles.results}>{results.map((story) => <StoryCard key={story.title} story={story}/>)}</div>
      : query ? <p className={styles.empty}>{ui(lang, 'searchNoStoriesFound')}</p> : null}
  </main>;
}

export default function SearchPage() {
  return <Suspense fallback={<main className={`width content ${styles.searchPage}`}><h1>Cari cerita</h1></main>}><SearchResults/></Suspense>;
}
