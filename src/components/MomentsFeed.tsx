import React, { useState, useEffect } from 'react';
import {
  Camera,
  Heart,
  MessageCircle,
  Send,
  Sparkles,
  Image as ImageIcon,
  X,
  Smile,
} from 'lucide-react';
import { Member, MomentPost } from '../types';
import { StorageService, subscribeToSync } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { compressImage } from '../utils/imageCompressor';
import { AvatarWith3DFrame } from './AvatarWith3DFrame';

interface MomentsFeedProps {
  currentUser: Member;
}

const FEELING_OPTIONS = [
  '🚀 उत्साहित (Excited)',
  '🎉 खुश (Celebrating)',
  '💼 काम पर (Working)',
  '🎮 गेमिंग मूड (Gaming)',
  '🏆 विजेता (Winning)',
];

export const MomentsFeed: React.FC<MomentsFeedProps> = ({ currentUser }) => {
  const [moments, setMoments] = useState<MomentPost[]>(() => StorageService.getMoments());
  const [postText, setPostText] = useState('');
  const [postImage, setPostImage] = useState<string>('');
  const [feeling, setFeeling] = useState<string>('');
  const [isPosting, setIsPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const unsubCloud = FirestoreService.subscribeToMoments((cloudPosts) => {
      if (cloudPosts && cloudPosts.length > 0) {
        StorageService.saveMoments(cloudPosts);
        setMoments(cloudPosts);
      }
    });
    const unsubLocal = subscribeToSync(() => {
      setMoments(StorageService.getMoments());
    });
    return () => {
      unsubCloud();
      unsubLocal();
    };
  }, []);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 900, 0.78);
      setPostImage(compressed);
      setErrorMsg('');
    } catch {
      setErrorMsg('फोटो प्रोसेस करने में समस्या आई। कृपया दूसरी इमेज चुनें।');
    }
    e.target.value = '';
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && !postImage) {
      setErrorMsg('कृपया कुछ लिखें या फोटो चुनें।');
      return;
    }
    setIsPosting(true);
    setErrorMsg('');
    try {
      await StorageService.createMomentPost(
        currentUser,
        postText.trim(),
        postImage || undefined,
        feeling || undefined
      );
      setMoments(StorageService.getMoments());
      setPostText('');
      setPostImage('');
      setFeeling('');
    } catch {
      setErrorMsg('मोमेंट शेयर करने में त्रुटि आई।');
    } finally {
      setIsPosting(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    const updatedList = await StorageService.toggleMomentLike(postId, currentUser.accId);
    if (updatedList) {
      setMoments(updatedList);
    }
  };

  const handleAddComment = async (postId: string) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    const updatedList = await StorageService.addMomentComment(postId, currentUser, text);
    if (updatedList) {
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      setExpandedComments((prev) => ({ ...prev, [postId]: true }));
      setMoments(updatedList);
    }
  };

  return (
    <div className="space-y-3">
      {/* Facebook-Style Composer */}
      <form
        onSubmit={handleCreatePost}
        className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs space-y-2.5"
      >
        <div className="flex items-start gap-2.5">
          <AvatarWith3DFrame
            avatarUrl={currentUser.avatarUrl}
            name={currentUser.fullName}
            frame={currentUser.avatarFrame || 'acc_dancing_circle'}
            size="sm"
          />
          <div className="flex-1 space-y-2">
            <textarea
              rows={2}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder={`${currentUser.fullName.split(' ')[0]}, आज आप कम्युनिटी के साथ क्या शेयर करना चाहते हैं? (मोमेंट / उपलब्धि / विचार)`}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#2874f0] resize-none"
            />
            {feeling && (
              <div className="inline-flex items-center gap-1.5 text-[11px] bg-amber-50 border border-amber-200 text-amber-900 font-bold px-2.5 py-0.5 rounded-full">
                <span>{feeling}</span>
                <button type="button" onClick={() => setFeeling('')} className="hover:text-red-600 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {postImage && (
              <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img src={postImage} alt="Moment preview" className="max-h-40 object-contain" />
                <button
                  type="button"
                  onClick={() => setPostImage('')}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {errorMsg && <p className="text-[11px] text-red-600 font-bold">{errorMsg}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold cursor-pointer">
              <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span>फोटो जोड़ें</span>
              <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            </label>

            <div className="relative">
              <select
                value={feeling}
                onChange={(e) => setFeeling(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer focus:outline-none"
                aria-label="Feeling"
              >
                <option value="">😊 फीलिंग चुनें</option>
                {FEELING_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPosting}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#2874f0] to-indigo-700 hover:brightness-110 text-white font-black text-xs shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span>{isPosting ? 'शेयर हो रहा...' : 'मोमेंट पोस्ट करें'}</span>
          </button>
        </div>
      </form>

      {/* Live Moments Feed */}
      {moments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-2">
          <Camera className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-xs font-bold text-slate-700">अभी तक कोई मोमेंट पोस्ट नहीं हुआ है</p>
          <p className="text-[11px] text-slate-500">
            अपना पहला मोमेंट, फोटो या सफलता कहानी ऊपर से शेयर करें!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {moments.map((post) => {
            const isLiked = (post.likes || []).includes(currentUser.accId);
            const comments = post.comments || [];
            const showComments = expandedComments[post.id] || comments.length > 0;
            const authorHandle = post.authorUsername ? `@${post.authorUsername}` : post.authorAccId;

            return (
              <div key={post.id} className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarWith3DFrame
                      avatarUrl={post.authorAvatar}
                      name={post.authorName}
                      frame={post.authorAvatarFrame || 'acc_medallion'}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-xs text-slate-900 truncate">{post.authorName}</span>
                        <span className="text-[10px] font-mono-acc text-[#2874f0] font-bold bg-blue-50 px-1.5 py-0.2 rounded">
                          {authorHandle}
                        </span>
                        {post.feeling && (
                          <span className="text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                            {post.feeling}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 block">
                        {new Date(post.createdAt).toLocaleString('hi-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {post.text && (
                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                    {post.text}
                  </p>
                )}

                {post.imageUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img src={post.imageUrl} alt="Moment" className="w-full max-h-72 object-contain mx-auto" />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                        isLiked
                          ? 'bg-rose-50 text-rose-600 border border-rose-200'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                      <span>{(post.likes || []).length} पसंद</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{comments.length} टिप्पणी</span>
                    </button>
                  </div>
                </div>

                {showComments && (
                  <div className="space-y-2 pt-1.5 border-t border-slate-100">
                    {comments.slice(-5).map((c) => (
                      <div key={c.id} className="bg-slate-50 rounded-xl px-2.5 py-1.5 text-[11px]">
                        <span className="font-black text-slate-900 mr-1.5">
                          {c.name}:
                        </span>
                        <span className="text-slate-700">{c.text}</span>
                      </div>
                    ))}
                    <div className="flex items-center gap-1.5">
                      <Smile className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddComment(post.id);
                          }
                        }}
                        placeholder="टिप्पणी लिखें..."
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] focus:outline-none focus:border-[#2874f0]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post.id)}
                        className="p-1.5 rounded-lg bg-[#2874f0] text-white cursor-pointer hover:brightness-110"
                        title="भेजें"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
