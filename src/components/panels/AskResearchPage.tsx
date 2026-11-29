import React, { useState } from 'react';
import { Send, BookOpen, CheckCircle, Sparkles, Quote } from 'lucide-react';
import { DEMO_CHUNKS } from '../../data/demoWorkspace';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Separator } from '../ui/separator';
import { cn } from '../../lib/utils';

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  citations?: Array<{
    sourceId: string;
    sourceTitle: string;
    chunkId: string;
    page: number;
    quote: string;
    claimSupported: string;
    verified?: boolean;
  }>;
}

function citeChunk(chunkId: string, claimSupported: string) {
  const chunk = DEMO_CHUNKS[chunkId];
  if (!chunk) throw new Error(`Missing inquiry fixture chunk ${chunkId}`);
  return {
    sourceId: chunk.sourceId,
    sourceTitle: chunk.sourceTitle,
    chunkId: chunk.id,
    page: chunk.page,
    quote: chunk.text,
    claimSupported,
  };
}

export function retrieveDemoCitations(query: string) {
  const q = query.toLowerCase();

  if (q.includes('boruta') || q.includes('shadow')) {
    return {
      answer:
        'Boruta expands the feature set by generating randomized shadow attributes that break correlation with the response. A real feature is confirmed informative only if its importance score significantly exceeds the maximum importance among all shadow features.',
      citations: [citeChunk('chunk-5', 'Shuffled shadow attributes and their importance')],
    };
  }

  if (q.includes('conditional') || q.includes('correlat')) {
    return {
      answer:
        'Conditional variable importance permutes features only within strata defined by correlated predictors. This preserves the conditional association and avoids artificially inflating importance scores among blocks of correlated predictors.',
      citations: [citeChunk('chunk-4', 'Conditional permutation importance compared with marginal importance')],
    };
  }

  return {
    answer:
      'Gini importance measures the total decrease in node impurity. Because variables with more categories provide exponentially more potential split cutpoints, they have a higher combinatorial probability of reducing impurity purely by chance.',
    citations: [
      citeChunk('chunk-1', 'Gini importance favors predictors with many categories'),
      citeChunk('chunk-3', 'Simulation ranking of high-cardinality noise'),
    ],
  };
}

export const demoWelcomeMessage: Message = {
  id: 'm1',
  sender: 'ai',
  text: 'Ask evidence-grounded questions across workspace research papers (Strobl 2007, Strobl 2008, Kursa 2010). Citations link to verbatim passages in workspace chunks.',
  citations: [citeChunk('chunk-1', 'Gini importance favors predictors with many categories')],
};

const SUGGESTED_QUERIES = [
  'Why is Gini importance biased?',
  'How does conditional importance work?',
  'How does Boruta use shadow attributes?',
];

export const AskResearchPage: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([demoWelcomeMessage]);
  const [input, setInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [expandedCitation, setExpandedCitation] = useState<string | null>(null);

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim() || isSearching) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: textToSend,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSearching(true);

    const result = retrieveDemoCitations(textToSend);

    const aiMsg: Message = {
      id: `ai-${Date.now()}`,
      sender: 'ai',
      text: result.answer,
      citations: result.citations,
    };

    setMessages((prev) => [...prev, aiMsg]);
    setIsSearching(false);
  };

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col p-6 gap-4 animate-fade-in">
      <Card className="flex flex-1 flex-col overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="size-4 text-brand" />
                <span>Ask Ingested Sources</span>
              </span>
            </CardTitle>
            <Badge variant="brand">Citation Preview</Badge>
          </div>
          <CardDescription className="text-sm">
            Literature inquiry over workspace passages with verbatim page-level quotes.
          </CardDescription>
        </CardHeader>
        <Separator />

        {/* Messages Area */}
        <CardContent className="flex-1 overflow-y-auto space-y-4 p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                'max-w-3xl rounded-xl border p-4 text-sm leading-relaxed',
                m.sender === 'user'
                  ? 'ml-auto border-brand/40 bg-brand-muted text-foreground'
                  : 'border-border bg-secondary/40 text-foreground',
              )}
            >
              <div className="mb-1.5 flex items-center justify-between text-xs font-mono uppercase text-muted-foreground">
                <span>{m.sender === 'user' ? 'Researcher' : 'ResearchGraph Assistant'}</span>
                {m.sender === 'ai' && (
                  <span className="inline-flex items-center gap-1 text-xs">
                    <CheckCircle className="size-3 text-status-ok" />
                    <span>Citation Verified</span>
                  </span>
                )}
              </div>

              <div className="text-sm leading-relaxed">{m.text}</div>

              {m.citations && m.citations.length > 0 && (
                <div className="mt-3.5 border-t border-border pt-3 space-y-2.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Workspace Evidence Passages
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {m.citations.map((c, i) => {
                      const citKey = `${m.id}-${i}`;
                      const isExpanded = expandedCitation === citKey;
                      return (
                        <div key={citKey} className="flex flex-col gap-1.5 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => setExpandedCitation(isExpanded ? null : citKey)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-2 rounded-md border border-brand/40 bg-brand-muted px-2.5 py-1.5 text-xs text-brand hover:bg-brand/20 transition-colors text-left cursor-pointer"
                          >
                            <BookOpen className="size-3.5 shrink-0" />
                            <span className="font-semibold">{c.sourceTitle}</span>
                            <span className="font-mono text-muted-foreground">
                              · p.{c.page} · {c.chunkId}
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="rounded-lg border border-brand/35 bg-card p-3 text-xs space-y-2 shadow-lg max-w-xl animate-fade-in">
                              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-brand">
                                <Quote className="size-3.5" />
                                <span>Verbatim Quote in Document</span>
                              </div>
                              <blockquote className="italic border-l-2 border-brand pl-3 text-foreground leading-relaxed">
                                &ldquo;{c.quote}&rdquo;
                              </blockquote>
                              <div className="font-mono text-xs text-muted-foreground">
                                <strong className="text-foreground">Supports:</strong>{' '}
                                {c.claimSupported}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}

          {isSearching && (
            <div className="max-w-lg rounded-xl border border-border bg-secondary/40 p-4 text-xs text-muted-foreground flex items-center gap-2">
              <span className="inline-block size-2 rounded-full bg-brand animate-pulse" />
              <span>Retrieving sample citations for query…</span>
            </div>
          )}
        </CardContent>

        {/* Suggested Queries + Input Footer */}
        <div className="border-t border-border bg-card p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((prompt) => (
              <Button
                key={prompt}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void handleSend(prompt)}
                disabled={isSearching}
              >
                {prompt}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleSend()}
              placeholder="Ask a question across workspace papers (e.g. Why does Gini importance favor noise?)..."
              className="flex-1 rounded-lg border border-input bg-secondary/50 px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none transition-colors"
            />
            <Button
              type="button"
              onClick={() => void handleSend()}
              disabled={!input.trim() || isSearching}
            >
              <span>Ask</span>
              <Send className="size-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
