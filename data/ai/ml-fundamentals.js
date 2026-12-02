/* Dev Recall — ML Fundamentals interview cheat sheet.
   Sources consulted: scikit-learn User Guide (cross-validation, model evaluation, preprocessing,
   ensembles, clustering, decomposition), imbalanced-learn docs, XGBoost docs, SHAP docs,
   Google Machine Learning Crash Course, "An Introduction to Statistical Learning", and common
   question lists (GeeksforGeeks, InterviewBit, roadmap.sh, popular GitHub ML interview repos).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. Library snippets (scikit-learn, imbalanced-learn, XGBoost, SHAP)
   have no `out` because those packages are not installed in the checker. */
DR.register({
  id: "ml-fundamentals",
  module: "ai",
  title: "ML Fundamentals",
  sub: "Learning types, bias-variance, validation, metrics and the core algorithms",
  lang: "py",
  intro: "Most ML and data-science interviews open with fundamentals before any deep learning. Interviewers check that you can **set up an honest experiment** (splits, cross-validation, no leakage), **explain why a model fails** (bias vs variance, regularisation), **pick the right metric** for the business problem, and **reason about the classic algorithms** and their trade-offs. The pure-Python snippets show the maths behind each idea; the scikit-learn snippets show how you would do it in real code. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "**AI** ⊃ **ML** ⊃ **DL**. ML learns rules from data instead of hand-coding them; deep learning is ML with many-layer neural networks that learn features themselves.",
    "**Supervised** = labelled data (regression, classification). **Unsupervised** = no labels (clustering, PCA). **Semi-supervised** = few labels + many unlabelled. **Self-supervised** = labels made from the data itself (next token). **RL** = agent learns from rewards.",
    "**Regression** predicts a number (MAE, RMSE, R²). **Classification** predicts a class or probability (precision, recall, F1, ROC-AUC, log loss).",
    "Split **train / validation / test**. Tune on validation (or CV), touch the test set **once** at the end. Use **stratified** splits for classification and **time-ordered** splits for time series.",
    "**Data leakage** = information the model will not have at prediction time sneaks into training. Fit scalers, imputers, encoders and SMOTE **inside a Pipeline**, on training folds only.",
    "**k-fold CV** trains k models, each validated on a different fold, and averages the scores. Stratified keeps class ratios; `TimeSeriesSplit` only trains on the past; `GroupKFold` keeps a user's rows together.",
    "**Bias** = error from too-simple assumptions (underfit: bad train and test). **Variance** = sensitivity to the training sample (overfit: great train, poor test). Total error ≈ bias² + variance + noise.",
    "Fix overfitting: more data, simpler model, **regularisation**, feature selection, early stopping, dropout, bagging. Fix underfitting: richer features, more complex model, less regularisation, train longer.",
    "**L1 (Lasso)** pushes weights to exactly zero → feature selection. **L2 (Ridge)** shrinks all weights smoothly and handles correlated features. **Elastic net** mixes both.",
    "**Standardisation** (z-score) for linear models, SVM, k-NN, PCA, neural nets. **Min-max** to [0, 1] when a bounded range is needed. Trees do not need scaling.",
    "Imbalanced data: accuracy lies. Use **PR-AUC, recall, F1**, plus **class weights**, resampling (SMOTE on the training folds only) and a **tuned decision threshold**.",
    "**Precision** = TP / (TP + FP): of the flagged, how many were right. **Recall** = TP / (TP + FN): of the real positives, how many we caught. **F1** = their harmonic mean.",
    "**ROC-AUC** = chance a random positive outscores a random negative; it looks optimistic on rare positives. **PR-AUC** focuses on the positive class, so prefer it for heavy imbalance.",
    "**Bagging** (Random Forest) trains deep trees in parallel on bootstrap samples → cuts variance. **Boosting** (XGBoost, LightGBM) trains shallow trees in sequence on the previous errors → cuts bias.",
    "Scale-sensitive: linear/logistic with regularisation, SVM, k-NN, k-means, PCA. **Curse of dimensionality**: in high dimensions distances look alike and data gets sparse.",
    "Explain models with **SHAP** (per-prediction feature contributions that add up to the output) and permutation importance. Impurity-based tree importance is biased towards high-cardinality features."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "ai-ml-dl", t: "AI vs ML vs DL & learning paradigms", level: "basic",
          tldr: "ML is the part of AI that learns from data. The paradigm depends on what feedback you have: labels, no labels, some labels, self-made labels or rewards.",
          points: [
            "**Artificial intelligence** is the broad goal of machines doing tasks that need intelligence. It includes rule-based systems, search and planning, not only learning.",
            "**Machine learning** learns a function from examples instead of hand-written rules. You give it data and an objective; it finds the parameters.",
            "**Deep learning** is ML with multi-layer neural networks. It learns its own features from raw data (pixels, text), but needs more data and compute.",
            "Classic ML on **tabular data** still often beats deep learning. Gradient-boosted trees are the usual baseline for structured data.",
            "**Self-supervised learning** creates labels from the data itself (predict the next word, fill in a masked patch). It is how large language models are pre-trained.",
            "**Reinforcement learning** has no fixed dataset: an agent acts, gets a reward, and learns a policy that maximises long-term reward.",
            "Supervised tasks split into **regression** (predict a number, judged by MAE/RMSE) and **classification** (predict a class, usually via a probability and a threshold; judged by precision, recall, ROC-AUC). Logistic regression is a classifier despite its name."
          ],
          table: {
            title: "Learning paradigms",
            head: ["Paradigm", "Data / feedback", "Typical tasks", "Examples"],
            rows: [
              ["Supervised", "Inputs with labels", "Regression, classification", "Price prediction, spam filter"],
              ["Unsupervised", "Inputs only", "Clustering, dimensionality reduction, anomaly detection", "k-means, PCA, DBSCAN"],
              ["Semi-supervised", "Few labels + many unlabelled rows", "Classification when labelling is costly", "Self-training, label spreading"],
              ["Self-supervised", "Labels generated from the input", "Pre-training representations", "Next-token prediction (GPT), masked LM (BERT), contrastive learning"],
              ["Reinforcement", "Rewards from an environment", "Sequential decisions, control", "Game playing, robotics, RLHF for LLMs"]
            ]
          },
          tips: [
            "Do not say “AI and ML are the same”. Say ML is a subset of AI, and DL is a subset of ML.",
            "Self-supervised is not the same as unsupervised: it still trains with a supervised loss, but the labels come for free from the data."
          ],
          qa: [
            ["What is the difference between AI, ML and deep learning?", "**AI** is the umbrella goal: machines doing intelligent tasks, even with hand-written rules. **ML** is the subset that learns patterns from data instead of rules. **Deep learning** is the subset of ML that uses many-layer neural networks and learns features automatically from raw data.\nIn practice: rules for a chess engine is AI but not ML; a gradient-boosted churn model is ML but not DL; an image CNN is DL."],
            ["Explain supervised vs unsupervised learning with examples.", "**Supervised** learning trains on inputs paired with the correct answer, then predicts the answer for new inputs. Examples: house price (regression), fraud yes/no (classification).\n**Unsupervised** learning has no labels and looks for structure: customer segments with k-means, compression with PCA, outliers with isolation forest."],
            ["What is the difference between regression and classification?", "**Regression** predicts a continuous value, like a price, and is judged with errors such as RMSE or MAE. **Classification** predicts a category, like spam or not spam, and is judged with confusion-matrix metrics or log loss.\nMany classifiers actually output a probability, and a **threshold** turns it into a class. **Multi-label** problems (several labels at once) use one sigmoid per label instead of a softmax."],
            ["How is reinforcement learning different from supervised learning?", "In **supervised** learning each example has the correct answer. In **reinforcement learning** the agent only gets a **reward signal**, often delayed, for actions it chose. It must balance **exploration and exploitation** and its own actions change the data it sees next."]
          ]
        },
        {
          id: "ml-workflow", t: "The ML workflow", level: "basic",
          tldr: "Frame the problem, get and split data, build a baseline, iterate on features and models with validation, test once, deploy and monitor.",
          points: [
            "**Frame the problem**: what decision will the prediction drive, what is the target, what metric matches the business cost?",
            "**Collect and explore data (EDA)**: distributions, missing values, outliers, class balance, label quality, time ranges.",
            "**Split early**: hold out a test set before you look too closely, so your choices are not tuned to it.",
            "**Baseline first**: predict the mean or majority class, then a simple linear model. Every complex model must beat it.",
            "**Iterate**: feature engineering, model choice, hyperparameter tuning, all judged by **cross-validation** on training data.",
            "**Evaluate once on test**, then **deploy** the whole pipeline (preprocessing + model) and **monitor** for data drift and concept drift; retrain when quality drops."
          ],
          code: {
            title: "A leak-free scikit-learn pipeline (illustrative)",
            src: `from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

num_cols = ["age", "income", "tenure_months"]
cat_cols = ["country", "plan"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42)

preprocess = ColumnTransformer([
    ("num", Pipeline([("impute", SimpleImputer(strategy="median")),
                      ("scale", StandardScaler())]), num_cols),
    ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
])
model = Pipeline([("prep", preprocess),
                  ("clf", LogisticRegression(max_iter=1000))])

# Preprocessing is re-fitted inside every CV fold -> no leakage
scores = cross_val_score(model, X_train, y_train, cv=5, scoring="roc_auc")
print(scores.mean(), scores.std())

model.fit(X_train, y_train)                  # final fit on all training data
print(model.score(X_test, y_test))           # touch the test set once`
          },
          tips: [
            "Ship the **whole pipeline**, not just the model. Training/serving skew (different preprocessing in production) is a classic failure.",
            "Most real-world gains come from better data and features, not from switching algorithms."
          ],
          qa: [
            ["Walk me through how you would approach a new ML problem.", "First I **frame it**: the decision it supports, the target, and a metric that reflects the business cost. Then **EDA** and data-quality checks. I **split off a test set** early, build a **trivial baseline** and a simple model, then iterate on features and models with **cross-validation**. I evaluate once on the test set, deploy the full pipeline, and **monitor** for drift with a retraining plan."],
            ["Why do you need a baseline model?", "A **baseline** (majority class, mean value, or a simple rule) tells you whether the ML model adds value at all. A 95% accuracy sounds great until you see that predicting the majority class also gives 95%. It also catches bugs: a complex model that cannot beat the baseline usually has a data or leakage problem."],
            ["What is data drift vs concept drift?", "**Data drift** (covariate shift) means the input distribution changes, for example a new customer segment. **Concept drift** means the relationship between inputs and target changes, for example fraud patterns adapting. Both degrade a deployed model, so you monitor input statistics and live performance and retrain when needed."]
          ]
        }
      ]
    },
    {
      g: "Honest evaluation: splits, leakage & CV",
      items: [
        {
          id: "data-splits", t: "Train / validation / test split", level: "basic",
          tldr: "Train fits parameters, validation picks hyperparameters and models, test gives one unbiased final estimate.",
          points: [
            "**Training set**: the model learns its parameters (weights, tree splits) here.",
            "**Validation set**: used to compare models, tune hyperparameters and do early stopping. Because you make choices on it, its score becomes optimistic.",
            "**Test set**: used **once** at the end to estimate performance on unseen data. If you tune on it, it stops being a test set.",
            "Common ratios: 60/20/20 or 70/15/15 for medium data. With millions of rows, 98/1/1 can be enough. With small data, use cross-validation instead of a fixed validation set.",
            "Use `stratify=y` to keep class ratios in each split. Split by **time** for forecasting and by **group** (user, patient) when rows from one entity are correlated.",
            "The test set should look like **production data**. If production is next month, the test set should be the latest month."
          ],
          code: {
            title: "Shuffled 60/20/20 split in pure Python",
            src: `import random

rows = list(range(20))            # pretend these are 20 labelled rows
rng = random.Random(42)           # fixed seed -> reproducible split
rng.shuffle(rows)

n = len(rows)
n_test, n_val = int(n * 0.2), int(n * 0.2)
test = rows[:n_test]
val = rows[n_test:n_test + n_val]
train = rows[n_test + n_val:]

print("train", len(train), sorted(train))
print("val  ", len(val), sorted(val))
print("test ", len(test), sorted(test))
print("overlap:", set(train) & set(val) | set(train) & set(test))`,
            out: `train 12 [0, 1, 2, 3, 6, 7, 8, 10, 11, 12, 16, 17]
val   4 [9, 13, 15, 18]
test  4 [4, 5, 14, 19]
overlap: set()`
          },
          tips: [
            "Remove **duplicates** before splitting, or the same row can land in train and test.",
            "Fix `random_state` so experiments are reproducible and comparable."
          ],
          qa: [
            ["Why do we need separate validation and test sets?", "Every time you pick a model or hyperparameter based on a score, you slightly **fit to that data**. The **validation set** absorbs this selection bias. The **test set** is kept untouched so the final number is an honest estimate of performance on new data."],
            ["How would you split data for a model that predicts next week's sales?", "Split **by time**, not randomly: train on older weeks, validate on the following weeks, test on the most recent weeks. A random split would let the model see the future, which **leaks** information and inflates the score."],
            ["Your model scores 0.95 in validation but 0.70 in production. What could be wrong?", "Common causes: **leakage** (a feature not available at prediction time), a **non-representative split** (random split on time-dependent data, same user in train and test), **overfitting to the validation set** through heavy tuning, **training/serving skew** in preprocessing, or **drift** since training. I would check each, starting with feature availability at prediction time."]
          ]
        },
        {
          id: "data-leakage", t: "Data leakage", level: "mid",
          tldr: "Leakage is when training uses information that will not exist at prediction time, so validation scores look great and production fails.",
          points: [
            "**Target leakage**: a feature is caused by or recorded after the target. Example: `refund_issued` used to predict fraud.",
            "**Train-test contamination**: preprocessing (scaling, imputation, encoding, feature selection, SMOTE) fitted on the full dataset before splitting.",
            "**Temporal leakage**: random splits on time-ordered data, or features computed with future values (rolling means that include today's target).",
            "**Group leakage**: the same patient, user or image appears in both train and test, so the model memorises the entity.",
            "Red flags: suspiciously high scores, one feature dominating importance, or a big gap between offline and online results.",
            "Fix: split first, put every learned transform inside a **Pipeline**, use time/group-aware CV, and audit each feature for “would I know this at prediction time?”"
          ],
          table: {
            head: ["Leak type", "Example", "Fix"],
            rows: [
              ["Target leakage", "`days_in_collections` to predict loan default", "Drop features recorded after the event"],
              ["Preprocessing on all data", "`StandardScaler().fit(X)` before `train_test_split`", "Fit transforms on train only, via Pipeline"],
              ["Resampling before split", "SMOTE on full data, then CV", "Resample inside each training fold (imblearn Pipeline)"],
              ["Temporal", "Random K-fold on stock prices", "`TimeSeriesSplit`, features from past only"],
              ["Group", "Same patient's scans in train and test", "`GroupKFold` / `GroupShuffleSplit`"]
            ]
          },
          code: {
            title: "Wrong vs right (illustrative)",
            src: `from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# WRONG: scaler and feature selector have already seen every validation fold
X_scaled = StandardScaler().fit_transform(X)
X_sel = SelectKBest(f_classif, k=20).fit_transform(X_scaled, y)
leaky = cross_val_score(LogisticRegression(max_iter=1000), X_sel, y, cv=5)

# RIGHT: every step is re-fitted on the training part of each fold
pipe = make_pipeline(StandardScaler(),
                     SelectKBest(f_classif, k=20),
                     LogisticRegression(max_iter=1000))
honest = cross_val_score(pipe, X, y, cv=5)`
          },
          tips: [
            "Feature selection using the target on the full data is one of the strongest leaks, especially with many features and few rows.",
            "Target/mean encoding must be computed out-of-fold; `TargetEncoder` in scikit-learn does this cross-fitting inside `fit_transform`."
          ],
          qa: [
            ["What is data leakage and how do you prevent it?", "**Data leakage** is when information unavailable at prediction time influences training, so offline metrics are too optimistic. I prevent it by **splitting first**, fitting all preprocessing inside a **Pipeline** on training folds only, using **time-based or group-based** splits where needed, and checking every feature for whether it is known at the moment of prediction."],
            ["Is it leakage to standardise the whole dataset before splitting?", "Yes, a mild form. The mean and standard deviation include test rows, so the training process has seen test statistics. The effect is often small for scaling but can be large for **imputation, target encoding, feature selection and oversampling**. The habit that avoids all of them is the same: fit on train, transform test."],
            ["A feature has extremely high importance and the AUC is 0.99. What do you do?", "Treat it as a **likely leak** until proven otherwise. Check when the feature is recorded relative to the target, how it is computed, and whether it is a proxy for the label (for example an ID or timestamp correlated with the split). Retrain without it and compare; validate on a strictly later time period."]
          ]
        },
        {
          id: "cross-validation", t: "Cross-validation: k-fold, stratified, time-series", level: "mid",
          tldr: "Cross-validation rotates the validation fold so every row is used for validation once, giving a more stable estimate than one split.",
          points: [
            "**k-fold**: split into k folds; train on k − 1, validate on the remaining one; repeat k times and average. k = 5 or 10 is typical.",
            "Report **mean and standard deviation** of the fold scores. A large spread means the estimate is noisy or the data is heterogeneous.",
            "**Stratified k-fold** keeps the class ratio in every fold. It is the default for classifiers in `cross_val_score` when `cv` is an integer.",
            "**TimeSeriesSplit** uses an expanding (or sliding) window: train on the past, validate on the next block. It never trains on the future.",
            "**GroupKFold** keeps all rows of one group in the same fold. **Leave-one-out** is k = n: low bias but expensive and high variance.",
            "**Nested CV**: an inner loop tunes hyperparameters, an outer loop estimates the performance of the whole tuning procedure."
          ],
          table: {
            head: ["Strategy", "Use when", "scikit-learn"],
            rows: [
              ["k-fold", "i.i.d. regression data", "`KFold(n_splits=5, shuffle=True)`"],
              ["Stratified k-fold", "Classification, especially imbalanced", "`StratifiedKFold`"],
              ["Time-series split", "Ordered data, forecasting", "`TimeSeriesSplit(n_splits=5, gap=...)`"],
              ["Group k-fold", "Several rows per user / patient", "`GroupKFold`, `StratifiedGroupKFold`"],
              ["Repeated k-fold", "Small data, want lower-variance estimate", "`RepeatedStratifiedKFold`"],
              ["Leave-one-out", "Very small data", "`LeaveOneOut`"]
            ]
          },
          code: [
            {
              title: "k-fold and expanding-window splits in pure Python",
              src: `def kfold(n, k):
    """Yield (train, val) index lists for k contiguous folds."""
    size, extra = divmod(n, k)
    start = 0
    for i in range(k):
        stop = start + size + (1 if i < extra else 0)
        val = list(range(start, stop))
        train = [j for j in range(n) if j < start or j >= stop]
        yield train, val
        start = stop

def time_series_split(n, k):
    """Expanding window: always train on the past, validate on the next block."""
    block = n // (k + 1)
    for i in range(1, k + 1):
        yield list(range(0, i * block)), list(range(i * block, (i + 1) * block))

print("k-fold (n=10, k=5)")
for i, (tr, va) in enumerate(kfold(10, 5)):
    print(f"  fold {i}: val={va} train_size={len(tr)}")

print("time-series (n=12, k=3)")
for tr, va in time_series_split(12, 3):
    print(f"  train={tr[0]}..{tr[-1]} val={va}")`,
              out: `k-fold (n=10, k=5)
  fold 0: val=[0, 1] train_size=8
  fold 1: val=[2, 3] train_size=8
  fold 2: val=[4, 5] train_size=8
  fold 3: val=[6, 7] train_size=8
  fold 4: val=[8, 9] train_size=8
time-series (n=12, k=3)
  train=0..2 val=[3, 4, 5]
  train=0..5 val=[6, 7, 8]
  train=0..8 val=[9, 10, 11]`
            },
            {
              title: "Same ideas in scikit-learn (illustrative)",
              src: `from sklearn.model_selection import (StratifiedKFold, TimeSeriesSplit,
                                     GroupKFold, cross_validate)

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
res = cross_validate(pipe, X, y, cv=cv,
                     scoring=["roc_auc", "average_precision"],
                     return_train_score=True)
print(res["test_roc_auc"].mean(), res["train_roc_auc"].mean())

ts_cv = TimeSeriesSplit(n_splits=5, gap=7)      # 7-row gap avoids overlap leaks
gkf_scores = cross_validate(pipe, X, y, groups=user_ids, cv=GroupKFold(5))`
            }
          ],
          tips: [
            "Comparing train and validation scores from `return_train_score=True` is the quickest bias/variance check.",
            "Cross-validation estimates the performance of the **procedure**; after choosing, refit on all training data."
          ],
          qa: [
            ["What is k-fold cross-validation and why use it?", "**k-fold CV** splits the training data into k folds, trains k models each with a different fold held out, and averages the validation scores. It uses all data for both training and validation, and gives a **more stable estimate** (with a spread) than a single split, which matters most on small datasets."],
            ["When should you use stratified k-fold?", "For **classification**, especially with **imbalanced classes**. Plain k-fold could put very few or zero positives in a fold, giving unreliable or undefined metrics. Stratification keeps the class ratio the same in every fold."],
            ["Why can't you use normal k-fold on time-series data?", "Shuffled k-fold trains on future rows and validates on past rows, which **leaks the future** and ignores autocorrelation, so scores are too optimistic. Use **forward-chaining** splits (`TimeSeriesSplit`): always train on earlier data and validate on the next period, optionally with a gap."],
            ["What is nested cross-validation?", "Two loops. The **inner CV** tunes hyperparameters; the **outer CV** evaluates the whole tune-then-fit procedure on folds the tuning never saw. It gives an unbiased performance estimate when you tune heavily, at the cost of much more compute."]
          ],
          hood: {
            impl: "A CV splitter is just a generator of (train_indices, validation_indices) pairs; the estimator is cloned and re-fitted for each pair.",
            diagram: `5-fold (shuffled, i.i.d.)            TimeSeriesSplit (expanding)
fold 1 │ V │ T │ T │ T │ T │          split 1 │ T │ V │   │   │   │
fold 2 │ T │ V │ T │ T │ T │          split 2 │ T │ T │ V │   │   │
fold 3 │ T │ T │ V │ T │ T │          split 3 │ T │ T │ T │ V │   │
fold 4 │ T │ T │ T │ V │ T │          split 4 │ T │ T │ T │ T │ V │
fold 5 │ T │ T │ T │ T │ V │                   time ──────────────►
score = mean(fold scores) ± std       never trains on the future`,
            points: [
              "Every row appears in a validation fold exactly once in k-fold; in a time-series split the earliest block is never validated.",
              "Cost is k full model fits, so for expensive models people use 3 folds or a single hold-out plus early stopping."
            ]
          }
        }
      ]
    },
    {
      g: "Features & data preparation",
      items: [
        {
          id: "feature-engineering", t: "Feature engineering, scaling & encoding", level: "basic",
          tldr: "Turn raw data into informative numeric features: scale numbers for distance- and gradient-based models, encode categories without inventing fake order.",
          points: [
            "**Feature engineering** examples: ratios (debt/income), date parts (hour, weekday), aggregates (orders in last 30 days), text counts, interactions, log transforms of skewed values.",
            "**Normalisation (min-max)**: x' = (x − min) / (max − min) → [0, 1]. Sensitive to outliers; new values can fall outside [0, 1].",
            "**Standardisation (z-score)**: x' = (x − μ) / σ → mean 0, std 1. The default for linear models, SVM, k-NN, PCA and neural nets. `RobustScaler` uses median/IQR for outliers.",
            "**Tree models** (decision trees, RF, gradient boosting) split on thresholds, so they do not need scaling.",
            "**One-hot encoding** for nominal categories with few values. **Ordinal encoding** only when the order is real (S < M < L), or for tree models.",
            "High-cardinality categories (zip code, product ID): **target encoding** (out-of-fold), frequency encoding, hashing, or embeddings. Handle unseen categories at prediction time."
          ],
          table: {
            title: "Encoding categoricals",
            head: ["Method", "How", "Good for", "Watch out"],
            rows: [
              ["One-hot", "One 0/1 column per category", "Nominal, low cardinality; linear models", "Column explosion; use `handle_unknown='ignore'`"],
              ["Ordinal / label", "Map to integers 0..k−1", "Ordered categories; tree models", "Implies a fake order for nominal data in linear models"],
              ["Target (mean)", "Replace by smoothed mean target", "High cardinality", "Leaks unless computed out-of-fold"],
              ["Frequency / count", "Replace by how often it appears", "High cardinality, trees", "Different categories can collide"],
              ["Hashing", "Hash into fixed number of columns", "Huge or streaming vocabularies", "Collisions, not invertible"],
              ["Embeddings", "Learned dense vectors", "Neural nets, very high cardinality", "Needs enough data"]
            ]
          },
          code: [
            {
              title: "Min-max vs z-score, fitted on train only",
              src: `from statistics import mean, pstdev

train = [20.0, 30.0, 40.0, 50.0, 60.0]   # e.g. ages in the training set
test = [35.0, 90.0]                      # 90 is outside the training range

lo, hi = min(train), max(train)          # fit on TRAIN only
mu, sd = mean(train), pstdev(train)

def minmax(x): return (x - lo) / (hi - lo)
def zscore(x): return (x - mu) / sd

print("min-max train:", [round(minmax(x), 2) for x in train])
print("z-score train:", [round(zscore(x), 2) for x in train])
print("min-max test :", [round(minmax(x), 2) for x in test])
print("z-score test :", [round(zscore(x), 2) for x in test])
print(f"mu={mu} sd={sd:.2f}")`,
              out: `min-max train: [0.0, 0.25, 0.5, 0.75, 1.0]
z-score train: [-1.41, -0.71, 0.0, 0.71, 1.41]
min-max test : [0.38, 1.75]
z-score test : [-0.35, 3.54]
mu=40.0 sd=14.14`
            },
            {
              title: "Encoding in scikit-learn (illustrative)",
              src: `from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import (OneHotEncoder, OrdinalEncoder,
                                   StandardScaler, TargetEncoder)

prep = ColumnTransformer([
    ("num", StandardScaler(), ["age", "income"]),
    ("nominal", OneHotEncoder(handle_unknown="ignore"), ["country"]),
    ("ordered", OrdinalEncoder(categories=[["S", "M", "L", "XL"]]), ["size"]),
    ("high_card", TargetEncoder(), ["merchant_id"]),   # cross-fitted internally
])`
            }
          ],
          tips: [
            "Fit scalers and encoders on the **training data only** and reuse the fitted object for validation, test and production.",
            "Log-transform heavily skewed positive features (income, counts) before linear models.",
            "The **dummy variable trap**: with an intercept and no regularisation, drop one one-hot column (`drop='first'`) to avoid perfect collinearity."
          ],
          qa: [
            ["What is the difference between normalisation and standardisation?", "**Normalisation (min-max)** rescales to a fixed range, usually [0, 1], using min and max; it is sensitive to outliers. **Standardisation** subtracts the mean and divides by the standard deviation, giving mean 0 and std 1 with no fixed bounds. I standardise by default for linear models, SVM, k-NN and PCA, and use min-max when an algorithm or input needs bounded values, such as pixel intensities."],
            ["Which algorithms need feature scaling and which do not?", "Scaling matters for anything using **distances, dot products or gradient descent**: k-NN, k-means, SVM, PCA, regularised linear/logistic regression, neural networks. **Tree-based** models (decision tree, random forest, gradient boosting) are scale-invariant because they only compare a feature with a threshold."],
            ["How do you encode a categorical feature with 10,000 values?", "One-hot would create 10,000 sparse columns. I would use **target encoding** computed out-of-fold with smoothing, **frequency encoding**, the **hashing trick**, or learned **embeddings** in a neural net. Rare values can be grouped into an “other” bucket, and there must be a rule for unseen values."]
          ]
        },
        {
          id: "class-imbalance", t: "Handling class imbalance", level: "adv",
          tldr: "When one class is rare, change the metric first, then use class weights, resampling on training folds only, and a tuned decision threshold.",
          points: [
            "Start with the **metric**: precision, recall, F1, PR-AUC or a cost-based metric. Accuracy is misleading when 99% of rows are negative.",
            "**Class weights** make mistakes on the rare class cost more in the loss: `class_weight='balanced'` in scikit-learn, `scale_pos_weight ≈ negatives / positives` in XGBoost.",
            "**Random undersampling** drops majority rows (fast, loses data). **Random oversampling** duplicates minority rows (can overfit).",
            "**SMOTE** creates synthetic minority points by interpolating between a minority sample and one of its k nearest minority neighbours. It works best with numeric features.",
            "**Threshold tuning**: keep a calibrated probability model and pick the threshold on validation data that maximises F1 or minimises expected cost. Often the simplest, strongest fix.",
            "Resampling changes the class prior, so predicted probabilities are no longer calibrated; re-calibrate if you need real probabilities."
          ],
          table: {
            head: ["Technique", "Pros", "Cons"],
            rows: [
              ["Class weights", "No data change, works with most models", "Probabilities get shifted"],
              ["Undersampling", "Fast, smaller training set", "Throws away information"],
              ["Oversampling / SMOTE", "Uses all data, more minority signal", "Overfitting, noisy synthetic points, leak risk"],
              ["Threshold tuning", "Cheap, directly targets business cost", "Needs good probability ranking and a validation set"],
              ["Anomaly detection framing", "Works with extremely rare positives", "Different model family and evaluation"]
            ]
          },
          code: [
            {
              title: "Choose the threshold by expected cost",
              src: `# Pick the decision threshold on VALIDATION data by expected business cost.
# Missing a fraud (FN) costs 50; a false alarm (FP) costs 1.
y = [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]
p = [0.9, 0.6, 0.1, 0.4, 0.2, 0.05, 0.3, 0.7, 0.15, 0.1,
     0.35, 0.2, 0.1, 0.05, 0.25, 0.45, 0.1, 0.2, 0.3, 0.1]

def cost(t):
    fp = sum(pi >= t and yi == 0 for pi, yi in zip(p, y))
    fn = sum(pi < t and yi == 1 for pi, yi in zip(p, y))
    return 1 * fp + 50 * fn, fp, fn

for t in (0.5, 0.4, 0.25, 0.1):
    c, fp, fn = cost(t)
    print(f"threshold={t:<4} FP={fp:>2} FN={fn} cost={c}")
best = min((0.5, 0.4, 0.25, 0.1), key=lambda t: cost(t)[0])
print("best threshold:", best)`,
              out: `threshold=0.5  FP= 1 FN=2 cost=101
threshold=0.4  FP= 2 FN=1 cost=52
threshold=0.25 FP= 5 FN=0 cost=5
threshold=0.1  FP=14 FN=0 cost=14
best threshold: 0.25`
            },
            {
              title: "Class weights and SMOTE inside CV (illustrative)",
              src: `from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline          # imblearn's Pipeline allows samplers
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.preprocessing import StandardScaler

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

weighted = Pipeline([("scale", StandardScaler()),
                     ("clf", LogisticRegression(class_weight="balanced",
                                                max_iter=1000))])

smote = Pipeline([("scale", StandardScaler()),
                  ("smote", SMOTE(random_state=42)),   # applied to training folds only
                  ("clf", LogisticRegression(max_iter=1000))])

for name, model in [("weights", weighted), ("smote", smote)]:
    print(name, cross_val_score(model, X, y, cv=cv,
                                scoring="average_precision").mean())`
            }
          ],
          tips: [
            "Never oversample **before** splitting: copies or neighbours of a test row end up in training.",
            "Do not resample the validation or test set; they must keep the real class ratio.",
            "scikit-learn 1.5+ has `TunedThresholdClassifierCV` to pick the threshold by cross-validation."
          ],
          qa: [
            ["How do you handle an imbalanced dataset?", "First pick a metric that reflects the rare class: **PR-AUC, recall at a fixed precision, F1 or expected cost**. Then try **class weights**, **resampling** (under-sampling, over-sampling or SMOTE, only on training folds), and **threshold tuning** on validation data. I use stratified CV throughout, and if positives are extremely rare I consider anomaly detection."],
            ["How does SMOTE work and what are its risks?", "**SMOTE** picks a minority sample, picks one of its k nearest minority neighbours, and creates a new point at a random spot on the line between them. Risks: it can create **noisy points** in overlapping regions, it is awkward for categorical features (use SMOTE-NC), and if applied before the split it **leaks** test information."],
            ["When would you lower the decision threshold below 0.5?", "When **false negatives are much more costly** than false positives, such as cancer screening or fraud detection, or when the model was trained on imbalanced data and its scores rarely cross 0.5. I pick the threshold on validation data by maximising a cost function or by hitting a required recall."]
          ]
        },
        {
          id: "dimensionality", t: "Curse of dimensionality & PCA", level: "adv",
          tldr: "As features grow, data becomes sparse and distances lose meaning; reduce dimensions with feature selection or projections like PCA.",
          points: [
            "The volume of the space grows exponentially with dimensions, so a fixed dataset covers it more and more **sparsely**. You need far more data to generalise.",
            "**Distance concentration**: in high dimensions the nearest and farthest neighbours are almost equally far, which hurts k-NN, k-means and other distance-based methods.",
            "More features also means more chance of **spurious correlations** and overfitting, especially when features ≫ rows.",
            "**PCA** finds orthogonal directions (principal components) of maximum variance, the eigenvectors of the covariance matrix, and projects data onto the top k.",
            "PCA is **linear, unsupervised and scale-sensitive**: standardise first. Choose k from the explained-variance curve, for example 95% of variance.",
            "Alternatives: **feature selection** (filter, wrapper, L1), **t-SNE / UMAP** for 2-D visualisation (not for features), autoencoders for non-linear compression."
          ],
          code: [
            {
              title: "Distances concentrate as dimensions grow",
              src: `import math
import random

rng = random.Random(0)

def contrast(dim, n=200):
    """(max - min) / min distance from one query to n random points."""
    q = [rng.random() for _ in range(dim)]
    d = [math.dist(q, [rng.random() for _ in range(dim)]) for _ in range(n)]
    return (max(d) - min(d)) / min(d)

for dim in (2, 10, 100, 1000):
    print(f"dim={dim:>4}  relative contrast={contrast(dim):.2f}")`,
              out: `dim=   2  relative contrast=26.83
dim=  10  relative contrast=2.28
dim= 100  relative contrast=0.43
dim=1000  relative contrast=0.09`
            },
            {
              title: "PCA in scikit-learn (illustrative)",
              src: `from sklearn.decomposition import PCA
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

pca_pipe = make_pipeline(StandardScaler(), PCA(n_components=0.95))
X_reduced = pca_pipe.fit_transform(X_train)        # keep 95% of variance

pca = pca_pipe.named_steps["pca"]
print(pca.n_components_)                    # how many components were kept
print(pca.explained_variance_ratio_[:5])    # variance share of the top 5`
            }
          ],
          table: {
            head: ["", "Feature selection", "Feature extraction (PCA)"],
            rows: [
              ["Output", "Subset of original features", "New combined features"],
              ["Interpretability", "High: features keep their meaning", "Low: components mix all features"],
              ["Uses target?", "Often (filter/wrapper/L1)", "No (PCA is unsupervised)"],
              ["Examples", "Mutual information, RFE, Lasso", "PCA, truncated SVD, autoencoders"]
            ]
          },
          tips: [
            "PCA keeps directions of high **variance**, not necessarily directions that predict the target.",
            "t-SNE distances between clusters are not meaningful; use it only to look at data."
          ],
          qa: [
            ["What is the curse of dimensionality?", "As the number of features grows, the space grows exponentially, so data becomes **sparse**, every point is far from every other, and **distances become nearly equal**. Distance-based models degrade, the data needed to generalise explodes, and overfitting gets easier. Remedies are feature selection, dimensionality reduction, regularisation and more data."],
            ["How does PCA work?", "Standardise the data, compute the **covariance matrix** (or do an SVD of the centred data), take its **eigenvectors** sorted by eigenvalue, and project onto the top k. Each component is a direction of maximum remaining variance, orthogonal to the previous ones. The eigenvalue tells how much variance that component explains."],
            ["PCA vs t-SNE?", "**PCA** is linear, deterministic, fast, keeps global structure, and can transform new data, so it works as a preprocessing step. **t-SNE** is non-linear and stochastic, keeps local neighbourhoods, and is mainly for 2-D/3-D **visualisation**; it has no simple transform for new points and its global distances are not meaningful."]
          ]
        }
      ]
    },
    {
      g: "Generalisation & training",
      items: [
        {
          id: "bias-variance", t: "Bias-variance, overfitting & underfitting", level: "mid",
          tldr: "Underfitting is high bias (too simple), overfitting is high variance (too sensitive to the training sample); the goal is the sweet spot with lowest validation error.",
          points: [
            "**Bias**: error from wrong or too-simple assumptions. A straight line on curved data has high bias at any sample size.",
            "**Variance**: how much the model changes when trained on a different sample. A deep unpruned tree has high variance.",
            "Expected test error (squared loss) = **bias² + variance + irreducible noise**. You can trade one for the other, but not remove the noise.",
            "**Underfitting** signs: high training error and high validation error, close together. **Overfitting** signs: low training error, much higher validation error.",
            "**Learning curves** (score vs training size) tell you whether more data will help: a large train-validation gap that shrinks with more data means variance.",
            "Modern deep nets can show **double descent**: test error can fall again past the interpolation point. The classic U-curve is still the expected interview answer."
          ],
          table: {
            title: "Diagnosis and remedies",
            head: ["", "Underfitting (high bias)", "Overfitting (high variance)"],
            rows: [
              ["Train error", "High", "Low"],
              ["Validation error", "High, close to train", "Much higher than train"],
              ["Typical cause", "Model too simple, weak features, too much regularisation", "Model too complex, too little data, noisy features"],
              ["Remedies", "More features, more complex model, less regularisation, train longer", "More data, regularisation, simpler model, feature selection, early stopping, dropout, bagging"],
              ["Examples", "Linear model on non-linear data, k-NN with huge k", "Unpruned tree, k-NN with k = 1, high-degree polynomial"]
            ]
          },
          tips: [
            "Always compare against both the training score and the baseline. A small train-validation gap with a poor score is underfitting, not success.",
            "Ensembles help both sides: bagging mainly reduces variance; boosting mainly reduces bias."
          ],
          qa: [
            ["Explain the bias-variance trade-off.", "**Bias** is error from overly simple assumptions; **variance** is error from being too sensitive to the specific training data. Making a model more flexible usually lowers bias but raises variance. Test error is roughly **bias² + variance + noise**, so we tune complexity (depth, regularisation, k) to minimise validation error, which sits between the two extremes."],
            ["How do you detect overfitting?", "Compare **training and validation** performance: a large gap, with training much better, means overfitting. **Learning curves** and validation curves over a hyperparameter (like tree depth) show where validation error starts rising while training error keeps falling."],
            ["Your model underfits. What do you try?", "Add **better features** or interactions, use a **more flexible model** (trees, boosting, a bigger network), **reduce regularisation**, and train longer. Getting more data rarely fixes underfitting, because the model cannot represent the pattern even with the data it has."]
          ],
          hood: {
            impl: "Training error keeps falling as complexity grows; validation error falls, bottoms out, then rises once the model starts fitting noise.",
            diagram: `error ▲
      │╲                                        ╱  validation error
      │ ╲╲                                    ╱
      │  ╲ ╲                               ╱
      │   ╲  ╲                         ╱
      │    ╲    ╲ _               _ ╱
      │     ╲       ‾‾ ─── ● ───‾‾      ● sweet spot
      │      ╲
      │        ╲ _
      │            ‾‾ ── __
      │                    ‾‾ ── ── __ __    training error
      └──────────────────────────────────────────► model complexity
       underfit (high bias)        overfit (high variance)`,
            points: [
              "Regularisation strength, tree depth, number of boosting rounds and k in k-NN are all knobs on the complexity axis.",
              "Bias² is how far the average prediction (over many training sets) is from the truth; variance is how much individual predictions scatter around that average."
            ]
          }
        },
        {
          id: "regularisation", t: "Regularisation: L1, L2 & elastic net", level: "mid",
          tldr: "Add a penalty on weight size to the loss: L1 zeros out weights (sparse), L2 shrinks them smoothly, elastic net combines both.",
          points: [
            "**L2 (Ridge)**: loss + λ·Σw². Shrinks all weights towards zero but rarely to exactly zero. Handles correlated features by spreading weight across them.",
            "**L1 (Lasso)**: loss + λ·Σ|w|. Pushes many weights to **exactly zero**, so it doubles as feature selection. With correlated features it tends to pick one arbitrarily.",
            "**Elastic net**: a mix of L1 and L2 (`l1_ratio`). Gets sparsity while staying stable with groups of correlated features.",
            "Bigger λ = simpler model = more bias, less variance. Tune λ with cross-validation (`RidgeCV`, `LassoCV`, `ElasticNetCV`).",
            "In scikit-learn, `alpha` is λ for Ridge/Lasso, but in `LogisticRegression` and `SVC`, **`C` is the inverse** (smaller C = stronger regularisation).",
            "Other regularisers: early stopping, dropout, weight decay, data augmentation, limiting tree depth or leaves, and ensembling."
          ],
          table: {
            head: ["", "L1 (Lasso)", "L2 (Ridge)", "Elastic net"],
            rows: [
              ["Penalty", "λ·Σ|w|", "λ·Σw²", "λ·(ρ·Σ|w| + (1−ρ)/2·Σw²)"],
              ["Weights", "Many exactly 0", "Small, non-zero", "Sparse but grouped"],
              ["Correlated features", "Picks one, unstable", "Shares weight", "Keeps groups together"],
              ["Use for", "Feature selection, sparse models", "Many small effects, multicollinearity", "p ≫ n, correlated groups"],
              ["Geometry", "Diamond constraint, corners on axes", "Circle constraint", "Rounded diamond"]
            ]
          },
          code: [
            {
              title: "L1 soft-thresholds, L2 shrinks (orthonormal features)",
              src: `# With orthonormal features, the regularised solutions have a closed form.
# w = the unregularised (OLS) weights, lam = penalty strength.
def ridge(w, lam):           # L2: shrink every weight by the same factor
    return w / (1 + lam)

def lasso(w, lam):           # L1: soft-threshold, small weights become exactly 0
    if abs(w) <= lam:
        return 0.0
    return w - lam if w > 0 else w + lam

ols = [4.0, -2.0, 0.5, -0.3]
for lam in (0.5, 1.0):
    print(f"lam={lam}")
    print("  ridge:", [round(ridge(w, lam), 2) for w in ols])
    print("  lasso:", [round(lasso(w, lam), 2) for w in ols])`,
              out: `lam=0.5
  ridge: [2.67, -1.33, 0.33, -0.2]
  lasso: [3.5, -1.5, 0.0, 0.0]
lam=1.0
  ridge: [2.0, -1.0, 0.25, -0.15]
  lasso: [3.0, -1.0, 0.0, 0.0]`
            },
            {
              title: "Tuning the penalty in scikit-learn (illustrative)",
              src: `from sklearn.linear_model import ElasticNetCV, LassoCV, RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ridge = make_pipeline(StandardScaler(), RidgeCV(alphas=[0.01, 0.1, 1, 10, 100]))
lasso = make_pipeline(StandardScaler(), LassoCV(cv=5, random_state=0))
enet = make_pipeline(StandardScaler(),
                     ElasticNetCV(l1_ratio=[0.2, 0.5, 0.8], cv=5, random_state=0))

lasso.fit(X_train, y_train)
coefs = lasso.named_steps["lassocv"].coef_
print("kept features:", (coefs != 0).sum(), "of", coefs.size)`
            }
          ],
          tips: [
            "**Scale features** before regularising; otherwise the penalty hits features with small units harder.",
            "The intercept is normally not penalised."
          ],
          qa: [
            ["What is the difference between L1 and L2 regularisation?", "Both add a weight penalty to the loss. **L1** adds the sum of absolute weights; its gradient has constant size, so small weights get pushed to **exactly zero**, giving a sparse model and built-in feature selection. **L2** adds the sum of squared weights; its pull shrinks as weights shrink, so weights get **small but non-zero**, and correlated features share the weight. Elastic net combines both."],
            ["Why does L1 produce sparse solutions?", "Geometrically, the L1 constraint region is a **diamond** with corners on the axes, and the loss contours usually first touch it at a corner where some weights are zero. Algebraically, the L1 update is a **soft-threshold**: any weight whose magnitude is below λ becomes exactly 0. L2's circle has no corners, so it only shrinks."],
            ["When would you use elastic net over Lasso?", "When features are **correlated in groups** or there are more features than rows. Lasso would arbitrarily keep one feature from a group and can select at most n features; **elastic net**'s L2 part keeps correlated features together and makes the selection more stable."]
          ]
        },
        {
          id: "loss-gradient-descent", t: "Loss functions & gradient descent", level: "mid",
          tldr: "The loss measures how wrong the model is; gradient descent repeatedly steps the parameters against the gradient of that loss.",
          points: [
            "**MSE** for regression (penalises big errors, matches Gaussian noise). **MAE** is robust to outliers. **Huber** is MSE near zero and MAE for big errors.",
            "**Log loss / binary cross-entropy** for probabilistic classification; **categorical cross-entropy** with softmax for multi-class. **Hinge loss** for SVMs.",
            "Update rule: **w ← w − η·∇L(w)**. η (learning rate) too small = slow; too large = divergence or oscillation.",
            "**Batch GD** uses all rows per step (stable, slow). **Stochastic GD** uses one row (noisy, can escape shallow minima). **Mini-batch** (32–512 rows) is the practical default.",
            "**Momentum** accumulates past gradients to speed through ravines. **RMSProp** scales steps per parameter. **Adam** combines both and is the default for neural nets (typical lr 1e-3).",
            "Linear and logistic regression losses are **convex**, so GD reaches the global minimum. Neural network losses are non-convex; GD finds a good local minimum or saddle region."
          ],
          table: {
            head: ["Loss", "Task", "Formula (per row)", "Notes"],
            rows: [
              ["MSE", "Regression", "(y − ŷ)²", "Sensitive to outliers; smooth gradient"],
              ["MAE", "Regression", "|y − ŷ|", "Robust; predicts the median"],
              ["Huber", "Regression", "Quadratic if |e| ≤ δ, else linear", "Best of both; tune δ"],
              ["Log loss", "Binary classification", "−[y·log p + (1−y)·log(1−p)]", "Punishes confident mistakes heavily"],
              ["Cross-entropy", "Multi-class", "−log p(true class)", "Used with softmax"],
              ["Hinge", "SVM", "max(0, 1 − y·f(x)), y ∈ {−1, +1}", "Zero loss beyond the margin"]
            ]
          },
          code: {
            title: "Linear regression with batch gradient descent",
            src: `# Fit y = w*x + b with batch gradient descent on MSE (pure Python).
xs = [1.0, 2.0, 3.0, 4.0, 5.0]
ys = [3.1, 4.9, 7.2, 8.8, 11.1]          # roughly y = 2x + 1
w, b, lr, n = 0.0, 0.0, 0.02, len(xs)

for epoch in range(1, 2001):
    preds = [w * x + b for x in xs]
    errs = [p - y for p, y in zip(preds, ys)]
    mse = sum(e * e for e in errs) / n
    dw = 2 / n * sum(e * x for e, x in zip(errs, xs))   # dMSE/dw
    db = 2 / n * sum(errs)                               # dMSE/db
    w, b = w - lr * dw, b - lr * db
    if epoch in (1, 10, 100, 2000):
        print(f"epoch {epoch:>4}: mse={mse:.4f} w={w:.3f} b={b:.3f}")`,
            out: `epoch    1: mse=57.2220 w=1.002 b=0.281
epoch   10: mse=0.0565 w=2.106 b=0.616
epoch  100: mse=0.0316 w=2.055 b=0.815
epoch 2000: mse=0.0214 w=1.990 b=1.050`
          },
          tips: [
            "Scale features before gradient descent; uneven scales make the loss surface a long narrow valley and slow convergence.",
            "Plot training and validation loss per epoch; a rising validation loss is the signal for **early stopping**.",
            "Loss is what you optimise; the metric is what you report. They can differ (train on log loss, report F1)."
          ],
          qa: [
            ["Explain gradient descent.", "**Gradient descent** minimises a loss by repeatedly computing the gradient (the direction of steepest increase) with respect to the parameters and taking a step in the opposite direction, scaled by the **learning rate**. Repeat until the loss stops improving. For convex losses like linear regression, it converges to the global minimum with a suitable learning rate."],
            ["Batch vs stochastic vs mini-batch gradient descent?", "**Batch** computes the gradient on the full dataset per step: accurate but slow and memory-heavy. **Stochastic** uses one example: very cheap and noisy, which can help escape poor regions but makes convergence jumpy. **Mini-batch** uses a small batch: it balances noise and speed and uses vectorised hardware well, so it is the standard."],
            ["What happens if the learning rate is too high or too low?", "**Too high**: steps overshoot the minimum, so the loss oscillates or diverges (often to NaN). **Too low**: training is very slow and may stall on plateaus. Fixes are learning-rate schedules (decay, warm-up, cosine) and adaptive optimisers like Adam."],
            ["Why use log loss instead of MSE for logistic regression?", "With a sigmoid output, MSE makes the loss **non-convex** and its gradients vanish when the model is confidently wrong. **Log loss** is convex for logistic regression, comes from maximum likelihood, and heavily penalises confident wrong predictions, giving strong gradients where they are needed."]
          ]
        }
      ]
    },
    {
      g: "Evaluation metrics",
      items: [
        {
          id: "classification-metrics", t: "Confusion matrix, precision, recall & F1", level: "basic",
          tldr: "Count TP, FP, FN and TN, then pick the metric whose errors matter most for the business problem.",
          points: [
            "**Accuracy** = (TP + TN) / all. Useful only when classes are balanced and errors cost the same.",
            "**Precision** = TP / (TP + FP). High precision = few false alarms. Prioritise when FP is costly (spam filter hiding real mail).",
            "**Recall (sensitivity, TPR)** = TP / (TP + FN). High recall = few misses. Prioritise when FN is costly (cancer screening, fraud).",
            "**Specificity (TNR)** = TN / (TN + FP). **FPR** = 1 − specificity.",
            "**F1** = 2PR / (P + R), the harmonic mean, so it is low if either is low. **Fβ** weights recall β times as much as precision (F2 for recall-heavy tasks).",
            "Multi-class averaging: **macro** (mean over classes, treats classes equally), **weighted** (by support), **micro** (pool all counts; equals accuracy for single-label multi-class)."
          ],
          table: {
            title: "Confusion matrix",
            head: ["", "Predicted positive", "Predicted negative"],
            rows: [
              ["Actual positive", "TP (hit)", "FN (miss, Type II error)"],
              ["Actual negative", "FP (false alarm, Type I error)", "TN (correct rejection)"]
            ]
          },
          code: {
            title: "Metrics from a confusion matrix",
            src: `y_true = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]
y_pred = [1, 1, 1, 0, 1, 0, 0, 0, 0, 0]

tp = sum(t == 1 and p == 1 for t, p in zip(y_true, y_pred))
fp = sum(t == 0 and p == 1 for t, p in zip(y_true, y_pred))
fn = sum(t == 1 and p == 0 for t, p in zip(y_true, y_pred))
tn = sum(t == 0 and p == 0 for t, p in zip(y_true, y_pred))

accuracy = (tp + tn) / len(y_true)
precision = tp / (tp + fp)
recall = tp / (tp + fn)                    # a.k.a. sensitivity, TPR
specificity = tn / (tn + fp)
f1 = 2 * precision * recall / (precision + recall)

print("            pred=1  pred=0")
print(f"actual=1    TP={tp}    FN={fn}")
print(f"actual=0    FP={fp}    TN={tn}")
print(f"accuracy={accuracy:.2f} precision={precision:.2f} recall={recall:.2f}")
print(f"specificity={specificity:.2f} f1={f1:.2f}")

# The accuracy trap: always predict the majority class on 95/5 data
y = [0] * 95 + [1] * 5
always_zero = sum(t == 0 for t in y) / len(y)
print(f"'always 0' accuracy on 95/5 data = {always_zero:.2f}, recall = 0.00")`,
            out: `            pred=1  pred=0
actual=1    TP=3    FN=1
actual=0    FP=1    TN=5
accuracy=0.80 precision=0.75 recall=0.75
specificity=0.83 f1=0.75
'always 0' accuracy on 95/5 data = 0.95, recall = 0.00`
          },
          tips: [
            "Precision and recall trade off through the **threshold**. Always state the threshold when you report them.",
            "In scikit-learn, `confusion_matrix(y_true, y_pred)` puts actual classes in rows and predicted in columns, ordered by label, so for 0/1 the layout is [[TN, FP], [FN, TP]]."
          ],
          qa: [
            ["Explain precision vs recall with an example.", "**Precision**: of everything the model flagged positive, how much was really positive. **Recall**: of all real positives, how many the model found.\nFor a fraud model, precision 0.9 means 9 of 10 alerts are real fraud; recall 0.6 means it catches 60% of all fraud. Lowering the threshold usually raises recall and lowers precision."],
            ["When would you prefer high recall over high precision?", "When a **missed positive is much worse** than a false alarm: disease screening, fraud, safety defects. A second check can filter false alarms cheaply. Prefer **precision** when false positives are costly, like auto-blocking user accounts or a spam filter that hides real mail."],
            ["Why F1 and not just the average of precision and recall?", "F1 is the **harmonic mean**, which is dominated by the smaller value. Precision 1.0 with recall 0.01 gives an arithmetic mean of about 0.5 but an F1 of about 0.02, which correctly says the model is nearly useless."],
            ["What is the difference between macro and micro averaging?", "**Macro** computes the metric per class and averages, so every class counts equally and rare classes matter. **Micro** pools all TP, FP and FN first, so frequent classes dominate. **Weighted** averages per-class scores by class size. Use macro when minority-class performance matters."]
          ]
        },
        {
          id: "roc-pr-auc", t: "ROC-AUC vs PR-AUC & thresholds", level: "adv",
          tldr: "ROC-AUC measures ranking over all thresholds using TPR vs FPR; PR-AUC uses precision vs recall and is more honest when positives are rare.",
          points: [
            "The **ROC curve** plots TPR (recall) against FPR at every threshold. **ROC-AUC** = probability that a random positive is scored higher than a random negative. 0.5 = random, 1.0 = perfect.",
            "ROC-AUC is **threshold-independent** and insensitive to class ratio, because TPR and FPR are each normalised within one class.",
            "With rare positives, FPR stays tiny even when false positives outnumber true positives, so ROC-AUC can look **optimistic**.",
            "The **PR curve** plots precision against recall. Its baseline is the **positive rate** (e.g. 0.01), not 0.5. Summarised as **average precision** (`average_precision_score`).",
            "AUC measures **ranking**, not calibration. A model can have high AUC but badly calibrated probabilities; check with a reliability curve or Brier score.",
            "Choosing the operating point is a separate step: pick the threshold for the needed recall, precision or minimum cost."
          ],
          table: {
            head: ["", "ROC-AUC", "PR-AUC (average precision)"],
            rows: [
              ["Axes", "TPR vs FPR", "Precision vs recall"],
              ["Random baseline", "0.5", "Positive class rate"],
              ["Uses true negatives?", "Yes (FPR)", "No"],
              ["Class imbalance", "Can look optimistic", "Sensitive, more informative"],
              ["Best for", "Balanced data, comparing rankers", "Rare positives: fraud, search, medical"]
            ]
          },
          code: {
            title: "AUC as pairwise ranking + threshold sweep",
            src: `# ROC-AUC = probability a random positive scores higher than a random negative.
y = [1, 1, 0, 1, 0, 0, 1, 0, 0, 0]
s = [0.9, 0.8, 0.7, 0.6, 0.55, 0.4, 0.35, 0.3, 0.2, 0.1]

pos = [si for si, yi in zip(s, y) if yi == 1]
neg = [si for si, yi in zip(s, y) if yi == 0]
pairs = [(p > n) + 0.5 * (p == n) for p in pos for n in neg]
print(f"ROC-AUC = {sum(pairs) / len(pairs):.3f}")

# Moving the threshold trades precision against recall.
for t in (0.75, 0.5, 0.3):
    pred = [1 if si >= t else 0 for si in s]
    tp = sum(p and yi for p, yi in zip(pred, y))
    fp = sum(p and not yi for p, yi in zip(pred, y))
    fn = sum((not p) and yi for p, yi in zip(pred, y))
    print(f"threshold={t:.2f} precision={tp / (tp + fp):.2f} recall={tp / (tp + fn):.2f}")`,
            out: `ROC-AUC = 0.833
threshold=0.75 precision=1.00 recall=0.50
threshold=0.50 precision=0.60 recall=0.75
threshold=0.30 precision=0.50 recall=1.00`
          },
          tips: [
            "AUC needs scores or probabilities (`predict_proba` / `decision_function`), not hard labels.",
            "Report PR-AUC together with the base rate so people can judge it."
          ],
          qa: [
            ["What does ROC-AUC mean intuitively?", "It is the **probability that the model ranks a randomly chosen positive above a randomly chosen negative**. 0.5 is random ranking, 1.0 is perfect ranking. It summarises performance across all thresholds, so it says nothing about which threshold to use."],
            ["When is PR-AUC better than ROC-AUC?", "With **heavy class imbalance** where you care about the positive class. FPR divides by the huge number of negatives, so many false positives barely move ROC-AUC. Precision directly counts false positives relative to true positives, so **PR-AUC** exposes the problem."],
            ["Can a model have high AUC but poor accuracy or F1?", "Yes. AUC measures **ranking**; accuracy and F1 depend on the **threshold**. If the scores rank well but are all shifted (e.g. every score below 0.5), the default threshold produces poor labels. Re-choosing the threshold or calibrating fixes it."],
            ["How do you choose a classification threshold?", "On **validation data**, sweep thresholds and pick the one that maximises the business objective: minimum expected cost (with FP and FN costs), F1, or the highest precision that still meets a required recall. Never pick it on the test set."]
          ],
          hood: {
            impl: "Sort rows by score, then lower the threshold one row at a time: each positive moves the ROC curve up, each negative moves it right.",
            diagram: `TPR ▲                             Precision ▲
1.0 │   ┌────────────── model       1.0 │──┐
    │  ┌┘          ╱                    │  └──┐   model
    │ ┌┘        ╱                       │     └───┐
    │ │      ╱  random (AUC 0.5)        │         └──┐
    │┌┘   ╱                   base rate ├ ─ ─ ─ ─ ─ ─ ─ ─ random
    │┘ ╱                                │
    └──────────────────► FPR            └──────────────────► Recall
    0                 1.0               0                  1.0`,
            points: [
              "Sorting makes AUC an O(n log n) computation; it is equivalent to the normalised Mann-Whitney U statistic.",
              "Average precision sums precision at each recall step weighted by the recall increase, avoiding the optimistic linear interpolation of a trapezoid PR-AUC."
            ]
          }
        },
        {
          id: "regression-metrics", t: "Regression metrics: MAE, MSE, RMSE, R²", level: "basic",
          tldr: "MAE is the average absolute error, RMSE punishes big errors more, and R² is the share of variance explained versus predicting the mean.",
          points: [
            "**MAE** = mean |y − ŷ|. Same units as the target, robust to outliers, easy to explain.",
            "**MSE** = mean (y − ŷ)². Squares errors, so large errors dominate. Units are squared.",
            "**RMSE** = √MSE. Back in target units; always ≥ MAE. A big gap between RMSE and MAE means some large errors.",
            "**R²** = 1 − SS_res / SS_tot. 1 is perfect, 0 equals predicting the mean, and it can be **negative** on new data if the model is worse than the mean.",
            "**Adjusted R²** penalises adding useless features. **MAPE** gives a percentage but explodes near zero targets and is asymmetric.",
            "Pick by cost: if a 10-unit miss is twice as bad as a 5-unit miss, use MAE; if it is much worse, use RMSE."
          ],
          table: {
            head: ["Metric", "Units", "Outlier sensitivity", "Read as"],
            rows: [
              ["MAE", "Target units", "Low", "Typical size of an error"],
              ["MSE", "Squared units", "High", "Optimisation-friendly loss"],
              ["RMSE", "Target units", "High", "Error with extra weight on big misses"],
              ["R²", "Unitless", "High", "Variance explained vs a mean baseline"],
              ["MAPE", "Percent", "Unstable near 0", "Average relative error"]
            ]
          },
          code: {
            title: "Computing regression metrics by hand",
            src: `import math

y_true = [3.0, 5.0, 2.5, 7.0, 4.5]
y_pred = [2.5, 5.0, 3.0, 8.0, 4.0]
n = len(y_true)

errs = [p - t for p, t in zip(y_pred, y_true)]
mae = sum(abs(e) for e in errs) / n
mse = sum(e * e for e in errs) / n
rmse = math.sqrt(mse)
mean_y = sum(y_true) / n
ss_res = sum(e * e for e in errs)
ss_tot = sum((t - mean_y) ** 2 for t in y_true)
r2 = 1 - ss_res / ss_tot

print(f"MAE={mae:.3f} MSE={mse:.3f} RMSE={rmse:.3f} R2={r2:.3f}")

# One big outlier error hurts MSE/RMSE much more than MAE
y_pred2 = y_pred[:-1] + [9.5]
errs2 = [p - t for p, t in zip(y_pred2, y_true)]
print(f"with outlier: MAE={sum(abs(e) for e in errs2) / n:.3f} "
      f"RMSE={math.sqrt(sum(e * e for e in errs2) / n):.3f}")`,
            out: `MAE=0.500 MSE=0.350 RMSE=0.592 R2=0.862
with outlier: MAE=1.400 RMSE=2.302`
          },
          tips: [
            "R² alone does not tell you if errors are acceptable; always report an error metric in target units too.",
            "A model trained with MSE predicts the conditional **mean**; one trained with MAE predicts the conditional **median**."
          ],
          qa: [
            ["What is the difference between MAE and RMSE?", "Both are in target units. **MAE** averages absolute errors, so every unit of error counts the same and it is robust to outliers. **RMSE** squares errors before averaging, so **large errors weigh much more**. RMSE ≥ MAE always; a large gap shows a few big misses."],
            ["Can R² be negative?", "Yes. **R² = 1 − SS_res / SS_tot** compares the model to always predicting the mean. On test data, if the model's squared error is larger than the mean predictor's, R² is negative, which means the model is worse than that trivial baseline."],
            ["Why might R² be misleading?", "Training R² never decreases when you add features, even useless ones, so use **adjusted R²** or validation R². A high R² can still hide errors too large for the business, and R² depends on the target's variance, so it is hard to compare across datasets."]
          ]
        }
      ]
    },
    {
      g: "Core algorithms",
      items: [
        {
          id: "linear-logistic", t: "Linear & logistic regression", level: "basic",
          tldr: "Linear regression fits a weighted sum to predict a number; logistic regression passes the weighted sum through a sigmoid to predict a probability.",
          points: [
            "**Linear regression**: ŷ = w·x + b, fitted by least squares (closed form via normal equations, or gradient descent).",
            "Assumptions: linear relationship, independent errors, constant error variance (homoscedasticity), no strong multicollinearity; normal errors matter for confidence intervals.",
            "**Logistic regression**: p = σ(w·x + b) where σ(z) = 1 / (1 + e^−z). Trained by minimising **log loss** (maximum likelihood). No closed form.",
            "A logistic coefficient is a change in **log-odds**; e^w is the **odds ratio** for a one-unit increase in that feature.",
            "The decision boundary is **linear** in the features. Add polynomial features or interactions for curved boundaries.",
            "Both are fast, interpretable, and strong baselines. scikit-learn's `LogisticRegression` uses L2 regularisation by default with `C=1.0`."
          ],
          code: [
            {
              title: "Logistic regression from scratch",
              src: `import math

def sigmoid(z): return 1 / (1 + math.exp(-z))

# 1 feature: hours studied -> passed (1) or failed (0)
xs = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0]
ys = [0, 0, 0, 1, 0, 1, 1, 1]
w, b, lr, n = 0.0, 0.0, 0.5, len(xs)

def log_loss():
    eps = 1e-12
    return -sum(y * math.log(sigmoid(w * x + b) + eps) +
                (1 - y) * math.log(1 - sigmoid(w * x + b) + eps)
                for x, y in zip(xs, ys)) / n

print(f"start loss={log_loss():.3f}")
for _ in range(3000):
    # gradient of log-loss is (p - y) * x: same shape as linear regression
    g = [sigmoid(w * x + b) - y for x, y in zip(xs, ys)]
    w -= lr * sum(gi * x for gi, x in zip(g, xs)) / n
    b -= lr * sum(g) / n
print(f"end   loss={log_loss():.3f} w={w:.2f} b={b:.2f}")
print(f"decision boundary x = {-b / w:.2f} hours")
for h in (1.0, 2.25, 3.5):
    print(f"P(pass | {h}h) = {sigmoid(w * h + b):.2f}")`,
              out: `start loss=0.693
end   loss=0.313 w=2.56 b=-5.77
decision boundary x = 2.25 hours
P(pass | 1.0h) = 0.04
P(pass | 2.25h) = 0.50
P(pass | 3.5h) = 0.96`
            },
            {
              title: "scikit-learn versions (illustrative)",
              src: `import numpy as np
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

reg = LinearRegression().fit(X_train, y_train)
print(reg.coef_, reg.intercept_)

clf = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=1000))
clf.fit(X_train, y_train)
proba = clf.predict_proba(X_test)[:, 1]          # P(class 1)
odds_ratios = np.exp(clf[-1].coef_[0])           # per 1-std increase in each feature`
            }
          ],
          table: {
            head: ["", "Linear regression", "Logistic regression"],
            rows: [
              ["Predicts", "Continuous value", "Probability of a class"],
              ["Output range", "(−∞, ∞)", "(0, 1) via sigmoid"],
              ["Loss", "MSE (least squares)", "Log loss (cross-entropy)"],
              ["Fitting", "Closed form or GD", "Iterative (lbfgs, saga, GD)"],
              ["Coefficient meaning", "Change in y per unit of x", "Change in log-odds per unit of x"]
            ]
          },
          tips: [
            "Multicollinearity does not hurt predictions much but makes individual coefficients unstable and hard to interpret; check VIF or use Ridge.",
            "If logistic regression does not converge, scale features and raise `max_iter`."
          ],
          qa: [
            ["What are the assumptions of linear regression?", "**Linearity** between features and target, **independent** errors, **homoscedasticity** (constant error variance), little **multicollinearity**, and for inference, **normally distributed** errors. Check them with residual plots; violations mainly hurt coefficient interpretation and confidence intervals more than raw prediction."],
            ["How do you interpret a logistic regression coefficient?", "A coefficient w means a one-unit increase in that feature changes the **log-odds** of the positive class by w, holding others fixed. Exponentiate it for the **odds ratio**: w = 0.7 gives e^0.7 ≈ 2, so the odds roughly double. With standardised features the unit is one standard deviation."],
            ["Can logistic regression solve non-linear problems?", "Its boundary is linear in the **inputs you give it**. If you add **polynomial features, interactions or splines**, the boundary becomes non-linear in the original space. Otherwise, use trees, kernel SVMs or neural networks."]
          ]
        },
        {
          id: "trees-ensembles", t: "Decision trees, random forest & gradient boosting", level: "mid",
          tldr: "A tree splits data with if/else rules; a random forest averages many decorrelated trees (bagging); gradient boosting adds shallow trees that fix previous errors.",
          points: [
            "A **decision tree** greedily picks the split that most reduces impurity: **Gini** or **entropy** for classification, MSE/variance for regression.",
            "Single trees are interpretable and need no scaling, but **overfit** easily. Control with `max_depth`, `min_samples_leaf`, `max_leaf_nodes` or cost-complexity pruning (`ccp_alpha`).",
            "**Random forest** = bagging + random feature subsets at each split (`max_features='sqrt'` for classifiers). Averaging decorrelated deep trees cuts **variance**. Out-of-bag rows give a free validation score.",
            "**Gradient boosting** fits trees one after another; each new tree fits the **negative gradient** (residuals for MSE) of the current ensemble. The learning rate shrinks each tree's contribution.",
            "**XGBoost** adds regularised objective, second-order gradients, sparsity-aware splits and fast parallel split finding. **LightGBM** uses histograms and leaf-wise growth. **CatBoost** handles categoricals natively with ordered target statistics.",
            "For tabular data, tuned **gradient-boosted trees** are usually the strongest model. Random forests are a robust, low-tuning baseline."
          ],
          table: {
            title: "Bagging vs boosting",
            head: ["", "Bagging (e.g. Random Forest)", "Boosting (e.g. XGBoost, LightGBM)"],
            rows: [
              ["Training", "Parallel, independent models", "Sequential, each fixes the previous"],
              ["Data per model", "Bootstrap sample (with replacement)", "All data, re-weighted or fitting residuals"],
              ["Base learners", "Deep, low-bias, high-variance trees", "Shallow, high-bias trees (weak learners)"],
              ["Mainly reduces", "Variance", "Bias (and variance with shrinkage)"],
              ["Overfitting risk", "Low; more trees does not overfit", "Higher; needs learning rate, early stopping"],
              ["Tuning effort", "Low", "Medium to high"]
            ]
          },
          code: [
            {
              title: "Gini, entropy and information gain",
              src: `import math
from collections import Counter

def gini(labels):
    n = len(labels)
    return 1 - sum((c / n) ** 2 for c in Counter(labels).values())

def entropy(labels):
    n = len(labels)
    return sum(-(c / n) * math.log2(c / n) for c in Counter(labels).values())

def weighted(metric, left, right):
    n = len(left) + len(right)
    return len(left) / n * metric(left) + len(right) / n * metric(right)

parent = ["yes"] * 5 + ["no"] * 5
split_a = (["yes"] * 4 + ["no"], ["yes"] + ["no"] * 4)    # good split
split_b = (["yes"] * 3 + ["no"] * 2, ["yes"] * 2 + ["no"] * 3)  # weak split

print(f"parent: gini={gini(parent):.3f} entropy={entropy(parent):.3f}")
for name, (l, r) in (("A", split_a), ("B", split_b)):
    gain = entropy(parent) - weighted(entropy, l, r)
    print(f"split {name}: weighted gini={weighted(gini, l, r):.3f} "
          f"info gain={gain:.3f}")
print("pure node:", gini(["yes"] * 4), entropy(["yes"] * 4))`,
              out: `parent: gini=0.500 entropy=1.000
split A: weighted gini=0.320 info gain=0.278
split B: weighted gini=0.480 info gain=0.029
pure node: 0.0 0.0`
            },
            {
              title: "Random forest and XGBoost (illustrative)",
              src: `from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier

rf = RandomForestClassifier(n_estimators=500, max_features="sqrt",
                            min_samples_leaf=2, oob_score=True,
                            n_jobs=-1, random_state=42)
rf.fit(X_train, y_train)
print("OOB accuracy:", rf.oob_score_)

xgb = XGBClassifier(n_estimators=2000, learning_rate=0.05, max_depth=6,
                    subsample=0.8, colsample_bytree=0.8,
                    scale_pos_weight=neg / pos,      # for imbalanced data
                    early_stopping_rounds=50, eval_metric="aucpr")
xgb.fit(X_train, y_train, eval_set=[(X_val, y_val)], verbose=False)
print("best iteration:", xgb.best_iteration)`
            }
          ],
          tips: [
            "Impurity-based `feature_importances_` favour high-cardinality and continuous features; prefer **permutation importance** or SHAP.",
            "In boosting, a lower learning rate needs more trees; tune them together and use early stopping.",
            "Trees cannot **extrapolate**: a tree regressor never predicts beyond the range of training targets."
          ],
          qa: [
            ["How does a decision tree choose a split?", "For every feature and candidate threshold, it measures how much the split reduces **impurity**: Gini or entropy for classification, variance (MSE) for regression, weighted by child sizes. It greedily takes the best split and repeats on each child until a stopping rule such as max depth or minimum samples per leaf."],
            ["How does a random forest reduce overfitting compared to one tree?", "Each tree is trained on a **bootstrap sample** and considers only a **random subset of features** at each split, so trees make different errors. Averaging many such **decorrelated** high-variance trees cancels much of the variance, while keeping the low bias of deep trees."],
            ["Explain the difference between bagging and boosting.", "**Bagging** trains many models independently and in parallel on bootstrap samples, then averages or votes; it mainly **reduces variance** (random forest). **Boosting** trains models sequentially, each focusing on what the previous ones got wrong, then adds them with weights; it mainly **reduces bias** (AdaBoost, gradient boosting, XGBoost) but can overfit without shrinkage and early stopping."],
            ["Why is XGBoost so popular, and what are its key hyperparameters?", "It is **fast, regularised and accurate** on tabular data: second-order gradient boosting with L1/L2 penalties on leaf weights, native missing-value handling, column/row subsampling and parallel split finding. Key knobs: `n_estimators` with **early stopping**, `learning_rate`, `max_depth`, `min_child_weight`, `subsample`, `colsample_bytree`, `reg_lambda`/`reg_alpha`, and `scale_pos_weight` for imbalance."]
          ],
          hood: {
            impl: "Gradient boosting starts from a constant prediction and adds trees that each fit the current residuals, scaled by the learning rate.",
            diagram: `Bagging (Random Forest)              Boosting (Gradient Boosting)
┌──────── data ────────┐             F0 = mean(y)
│ bootstrap samples    │               │ residuals r1 = y − F0
▼          ▼          ▼               ▼
┌──────┐ ┌──────┐ ┌──────┐          ┌──────┐  F1 = F0 + η·tree1
│tree 1│ │tree 2│ │tree 3│ parallel │tree 1│
└──┬───┘ └──┬───┘ └──┬───┘          └──┬───┘  r2 = y − F1
   └────────┼────────┘                 ▼
            ▼                       ┌──────┐  F2 = F1 + η·tree2
   average / majority vote          │tree 2│  ... sequential
                                    └──────┘`,
            points: [
              "For MSE loss the negative gradient is exactly the residual y − F; for log loss it is y − p, so the same idea works for classification.",
              "Shrinkage (η around 0.01–0.1) plus many trees generalises better than a few big steps."
            ]
          }
        },
        {
          id: "svm-knn-nb", t: "SVM, k-NN & Naive Bayes", level: "mid",
          tldr: "SVM finds the widest-margin boundary (with kernels for curves), k-NN votes among the nearest training points, Naive Bayes applies Bayes' rule assuming independent features.",
          points: [
            "**SVM** maximises the **margin** between classes; only the **support vectors** (points on or inside the margin) define the boundary. Soft margin parameter **C**: large C = fewer violations allowed = less regularisation.",
            "The **kernel trick** computes dot products in a high-dimensional feature space without building it: linear, polynomial, **RBF** (`gamma` controls how local each point's influence is).",
            "SVMs need **scaled features**, train in roughly O(n²)–O(n³), and do not output probabilities natively (`probability=True` adds Platt scaling with internal CV).",
            "**k-NN** is a lazy learner: no training, prediction = majority vote (or average) of the k nearest points. Needs scaling, suffers from the curse of dimensionality, and is slow at prediction time without index structures.",
            "**Naive Bayes**: P(class | x) ∝ P(class)·Π P(xᵢ | class), assuming features are independent given the class. Gaussian, Multinomial (word counts) and Bernoulli variants.",
            "Naive Bayes is very fast, works with little data and is a strong **text classification** baseline; its probabilities are poorly calibrated. Use **Laplace smoothing** (`alpha`) to avoid zero probabilities."
          ],
          table: {
            head: ["", "SVM", "k-NN", "Naive Bayes"],
            rows: [
              ["Type", "Discriminative, margin-based", "Instance-based (lazy)", "Generative, probabilistic"],
              ["Training cost", "High for large n", "None (store data)", "Very low"],
              ["Prediction cost", "Depends on number of support vectors", "High: distance to all points", "Very low"],
              ["Needs scaling?", "Yes", "Yes", "No"],
              ["Key hyperparameters", "C, kernel, gamma", "k, distance metric, weights", "alpha (smoothing), variant"],
              ["Shines on", "Medium data, high-dimensional, clear margins", "Small low-dimensional data, baselines", "Text, spam, very small data"]
            ]
          },
          code: {
            title: "k-NN from scratch: k changes the answer",
            src: `import math
from collections import Counter

train = [((1.0, 1.0), "A"), ((1.5, 2.0), "A"), ((2.0, 1.5), "A"),
         ((6.0, 6.0), "B"), ((6.5, 7.0), "B"), ((7.0, 6.5), "B"),
         ((4.0, 4.5), "B")]

def knn(query, k):
    # "Training" is just storing the data; all the work happens at query time.
    nearest = sorted(train, key=lambda row: math.dist(query, row[0]))[:k]
    votes = Counter(label for _, label in nearest)
    return votes.most_common(1)[0][0], [lbl for _, lbl in nearest]

for q in [(2.0, 2.0), (3.5, 3.5), (6.0, 5.0)]:
    for k in (1, 3):
        label, neigh = knn(q, k)
        print(f"query={q} k={k} -> {label} neighbours={neigh}")`,
            out: `query=(2.0, 2.0) k=1 -> A neighbours=['A']
query=(2.0, 2.0) k=3 -> A neighbours=['A', 'A', 'A']
query=(3.5, 3.5) k=1 -> B neighbours=['B']
query=(3.5, 3.5) k=3 -> A neighbours=['B', 'A', 'A']
query=(6.0, 5.0) k=1 -> B neighbours=['B']
query=(6.0, 5.0) k=3 -> B neighbours=['B', 'B', 'B']`
          },
          tips: [
            "Use an odd k for binary k-NN to avoid ties, and `weights='distance'` to let closer neighbours count more.",
            "For large datasets, a linear SVM (`LinearSVC`) or logistic regression scales much better than a kernel SVM."
          ],
          qa: [
            ["How does an SVM work?", "It finds the hyperplane that separates the classes with the **maximum margin**, the distance to the nearest points, which are the **support vectors**. A soft margin, controlled by **C**, allows some violations for noisy data. For non-linear data, a **kernel** implicitly maps points to a higher-dimensional space where a linear separator exists."],
            ["What is the kernel trick?", "Many algorithms, including the SVM dual, only need **dot products** between points. A kernel function K(x, z) returns the dot product of x and z in a transformed feature space directly, without computing the transformation. The RBF kernel corresponds to an infinite-dimensional space, yet costs only one exponential to evaluate."],
            ["What are C and gamma in an RBF SVM?", "**C** trades margin width against training errors: high C fits training data tightly (risk of overfitting), low C allows a wider, softer margin. **gamma** sets how far one training point's influence reaches: high gamma makes very local, wiggly boundaries; low gamma makes smooth ones. Tune both together on a log grid."],
            ["Why is Naive Bayes “naive”, and why does it still work?", "It assumes all features are **conditionally independent given the class**, which is rarely true (words in a sentence are correlated). It still works because classification only needs the **correct class to have the highest score**, not accurate probabilities, and the simple model has low variance, so it does well with little data and many features."]
          ]
        },
        {
          id: "clustering", t: "Clustering: k-means & DBSCAN", level: "mid",
          tldr: "k-means splits data into k round clusters around centroids; DBSCAN finds dense regions of any shape and marks sparse points as noise.",
          points: [
            "**k-means** alternates two steps: assign each point to the nearest centroid, move each centroid to the mean of its points. It minimises **inertia** (within-cluster squared distance) and converges to a local optimum.",
            "Use **k-means++** initialisation and several restarts (`n_init`). Scale features first. It assumes roughly spherical, similar-size clusters and is sensitive to outliers.",
            "Choose k with the **elbow method** (inertia vs k), **silhouette score** (−1 to 1, higher is better) or domain knowledge.",
            "**DBSCAN** has two parameters: `eps` (neighbourhood radius) and `min_samples`. Core points have at least `min_samples` neighbours within eps; clusters grow from core points; the rest are **noise** (label −1).",
            "DBSCAN does not need k, finds **arbitrary shapes** and handles outliers, but struggles when clusters have very different densities. **HDBSCAN** addresses that.",
            "Other options: **hierarchical (agglomerative)** clustering with a dendrogram, **Gaussian mixture models** for soft, elliptical clusters."
          ],
          table: {
            head: ["", "k-means", "DBSCAN", "Hierarchical", "GMM"],
            rows: [
              ["Need k?", "Yes", "No (eps, min_samples)", "No (cut the dendrogram)", "Yes"],
              ["Cluster shape", "Spherical", "Arbitrary", "Depends on linkage", "Elliptical"],
              ["Outliers", "Pulled into clusters", "Labelled noise", "Own small clusters", "Low probability"],
              ["Scales to", "Very large data", "Medium-large (with index)", "Small-medium (O(n²) memory)", "Medium"],
              ["Assignment", "Hard", "Hard + noise", "Hard", "Soft (probabilities)"]
            ]
          },
          code: [
            {
              title: "k-means: assignment and update steps",
              src: `import math

points = [(1, 1), (1.5, 2), (3, 4), (5, 7), (3.5, 5), (4.5, 5), (3.5, 4.5)]
centroids = [(1, 1), (5, 7)]          # k=2, initial guesses

for step in range(1, 4):
    # 1) assignment step: each point joins its nearest centroid
    clusters = [[] for _ in centroids]
    for p in points:
        i = min(range(len(centroids)), key=lambda c: math.dist(p, centroids[c]))
        clusters[i].append(p)
    # 2) update step: move each centroid to the mean of its points
    new = [tuple(round(sum(v) / len(c), 2) for v in zip(*c)) for c in clusters]
    inertia = sum(math.dist(p, new[i]) ** 2 for i, c in enumerate(clusters) for p in c)
    print(f"step {step}: sizes={[len(c) for c in clusters]} centroids={new} "
          f"inertia={inertia:.2f}")
    if new == centroids:
        print("converged")
        break
    centroids = new`,
              out: `step 1: sizes=[3, 4] centroids=[(1.83, 2.33), (4.12, 5.38)] inertia=12.21
step 2: sizes=[2, 5] centroids=[(1.25, 1.5), (3.9, 5.1)] inertia=8.52
step 3: sizes=[2, 5] centroids=[(1.25, 1.5), (3.9, 5.1)] inertia=8.52
converged`
            },
            {
              title: "scikit-learn versions (illustrative)",
              src: `from sklearn.cluster import DBSCAN, KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

Xs = StandardScaler().fit_transform(X)

for k in range(2, 9):
    km = KMeans(n_clusters=k, init="k-means++", n_init=10, random_state=0).fit(Xs)
    print(k, round(km.inertia_, 1), round(silhouette_score(Xs, km.labels_), 3))

db = DBSCAN(eps=0.5, min_samples=5).fit(Xs)
n_noise = (db.labels_ == -1).sum()`
            }
          ],
          tips: [
            "Inertia always falls as k grows, so you look for the **elbow**, not the minimum.",
            "For DBSCAN, pick eps from the “knee” of a sorted k-distance plot (distance to the min_samples-th neighbour)."
          ],
          qa: [
            ["Explain the k-means algorithm.", "Pick k initial centroids (k-means++ spreads them out). Then repeat: **assign** every point to its nearest centroid, and **update** each centroid to the mean of its assigned points, until assignments stop changing. Each step can only lower the within-cluster sum of squares, so it converges, but only to a **local** optimum, so we run several initialisations."],
            ["How do you choose k in k-means?", "Plot inertia against k and look for the **elbow** where gains flatten; compute the **silhouette score** for each k and prefer higher; or use the gap statistic. Business constraints matter too, for example how many customer segments the marketing team can act on."],
            ["k-means vs DBSCAN?", "**k-means** needs k, assumes compact round clusters of similar size, assigns every point (outliers included), and scales very well. **DBSCAN** needs eps and min_samples instead of k, finds clusters of **any shape**, marks low-density points as **noise**, but struggles with clusters of varying density and with high-dimensional data."]
          ]
        }
      ]
    },
    {
      g: "Model selection & explainability",
      items: [
        {
          id: "tuning-interpretability", t: "Hyperparameter tuning & interpretability (SHAP)", level: "adv",
          tldr: "Tune hyperparameters with cross-validated search (random or Bayesian beats grid in high dimensions), then explain the model with SHAP and permutation importance.",
          points: [
            "**Parameters** are learned from data (weights, splits). **Hyperparameters** are set before training (learning rate, depth, C, k) and tuned on validation data.",
            "**Grid search** tries every combination: simple but exponential. **Random search** samples combinations and finds good regions faster when only a few hyperparameters matter.",
            "**Bayesian optimisation** (e.g. Optuna's TPE) models score vs hyperparameters and samples promising areas. **Successive halving / Hyperband** stop bad trials early.",
            "Search on **log scales** for rates and penalties (1e-4 to 1e1), tune inside a Pipeline with CV, and keep a final untouched test set.",
            "**SHAP** gives each feature a contribution to one prediction, based on Shapley values from game theory. Contributions **add up** to prediction − baseline (expected value). `TreeExplainer` is exact and fast for tree ensembles.",
            "Other tools: **permutation importance** (drop in score when a feature is shuffled), **partial dependence / ICE** plots, **LIME** (local surrogate model), and inherently interpretable models (linear, small trees)."
          ],
          table: {
            head: ["Method", "Scope", "Pros", "Cons"],
            rows: [
              ["Coefficients", "Global", "Exact for linear models", "Needs scaled features; misleading with collinearity"],
              ["Impurity importance", "Global (trees)", "Free after training", "Biased to high-cardinality features; train data only"],
              ["Permutation importance", "Global", "Model-agnostic, on validation data", "Misleading with correlated features"],
              ["SHAP", "Local + global", "Additive, consistent, rich plots", "Slow for non-tree models; correlation caveats"],
              ["LIME", "Local", "Model-agnostic, simple", "Unstable; depends on sampling"],
              ["Partial dependence", "Global", "Shows the shape of an effect", "Assumes feature independence"]
            ]
          },
          code: [
            {
              title: "Random search inside a pipeline (illustrative)",
              src: `from scipy.stats import loguniform, randint
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold

search = RandomizedSearchCV(
    HistGradientBoostingClassifier(early_stopping=True, random_state=0),
    param_distributions={
        "learning_rate": loguniform(1e-3, 3e-1),
        "max_leaf_nodes": randint(15, 255),
        "min_samples_leaf": randint(10, 200),
        "l2_regularization": loguniform(1e-6, 1e1),
    },
    n_iter=50, scoring="average_precision",
    cv=StratifiedKFold(5, shuffle=True, random_state=0),
    n_jobs=-1, random_state=0)
search.fit(X_train, y_train)
print(search.best_params_, search.best_score_)`
            },
            {
              title: "Explaining a tree model with SHAP (illustrative)",
              src: `import shap
from sklearn.inspection import permutation_importance
from xgboost import XGBRegressor

model = XGBRegressor(n_estimators=300, max_depth=4).fit(X_train, y_train)

explainer = shap.TreeExplainer(model)
sv = explainer(X_test)                 # one SHAP value per row x feature
shap.plots.beeswarm(sv)                # global: which features matter, and how
shap.plots.waterfall(sv[0])            # local: why row 0 got its prediction

perm = permutation_importance(model, X_test, y_test, n_repeats=10, random_state=0)
print(perm.importances_mean)`
            }
          ],
          tips: [
            "If the best value is at the **edge of your search range**, widen the range and search again.",
            "SHAP explains the **model**, not the real world: it shows correlation the model uses, not causation."
          ],
          qa: [,
            ["Grid search vs random search vs Bayesian optimisation?", "**Grid search** evaluates every combination; cost grows exponentially and it wastes trials on unimportant dimensions. **Random search** samples combinations, so with the same budget it tries more distinct values of each important hyperparameter, and usually wins. **Bayesian optimisation** builds a surrogate model of the score and picks the next trial where improvement is likely, which is most efficient when each trial is expensive."],
            ["What are SHAP values?", "SHAP assigns each feature a **contribution** to a single prediction, using **Shapley values**: the feature's average marginal contribution over all possible orders of adding features. The contributions plus the baseline (average prediction) **sum exactly** to the model's output. Aggregating absolute SHAP values across rows gives global importance."],
            ["Why not trust a random forest's built-in feature importance?", "Impurity-based importance is computed on **training data** and is **biased towards features with many unique values**, such as IDs or continuous features, even if they are noise. **Permutation importance** on validation data or **SHAP** are more reliable. All methods can split credit oddly between **correlated** features."],
            ["Stakeholders want to know why a loan was rejected. How do you approach it?", "Use a **local explanation**: SHAP values for that application, showing which features pushed the score towards rejection and by how much, translated into plain reasons (e.g. high debt-to-income). For regulated decisions, consider an **inherently interpretable model** or monotonic constraints, check fairness across groups, and make sure explanations only reference features the applicant can understand."]
          ],
          hood: {
            impl: "SHAP's additive property: start at the model's expected output on background data and add each feature's contribution to reach this row's prediction.",
            diagram: `base value E[f(x)] = 0.20  (average predicted default rate)

  0.20 ──┬─ + 0.25  debt_to_income = 0.62   ███████████▶
         ├─ + 0.08  missed_payments = 2     ███▶
         ├─ − 0.05  years_employed = 9    ◀██
         └─ − 0.03  savings = high         ◀█
                                          ─────────────
  f(x) = 0.20 + 0.25 + 0.08 − 0.05 − 0.03 = 0.45  (this row)`,
            points: [
              "Exact Shapley values need every feature subset (2^M); TreeExplainer computes them exactly for trees in polynomial time by walking the tree paths.",
              "KernelExplainer is model-agnostic but approximates with sampling and is slow, so use model-specific explainers when you can."
            ]
          }
        },
        {
          id: "algorithm-choice", t: "Choosing an algorithm", level: "adv",
          tldr: "Choose by data type and size, need for interpretability, latency and how much tuning you can afford; always start from a simple baseline.",
          points: [
            "**Tabular, structured data**: start with logistic/linear regression, then gradient-boosted trees (XGBoost, LightGBM, CatBoost, `HistGradientBoosting*`).",
            "**Images, audio, raw text**: deep learning (CNNs, transformers), usually fine-tuning a pre-trained model.",
            "**Need explanations or regulation**: linear models, small trees, or boosting with monotonic constraints plus SHAP.",
            "**Little data**: simple, regularised models (logistic, Naive Bayes, small RF); strong priors beat flexible models.",
            "**Low latency or tiny memory**: linear models or small trees; avoid k-NN and big ensembles at serving time.",
            "**No labels**: clustering (k-means, DBSCAN), dimensionality reduction (PCA), anomaly detection (isolation forest)."
          ],
          table: {
            title: "Algorithm cheat table",
            head: ["Algorithm", "Type", "Strengths", "Weaknesses", "Needs scaling?"],
            rows: [
              ["Linear / logistic regression", "Supervised", "Fast, interpretable, good baseline", "Linear boundary only", "Yes"],
              ["Decision tree", "Supervised", "Readable rules, mixed data", "High variance, unstable", "No"],
              ["Random forest", "Supervised (bagging)", "Robust, little tuning, OOB score", "Large models, slower inference", "No"],
              ["Gradient boosting / XGBoost", "Supervised (boosting)", "Top accuracy on tabular data", "More tuning, can overfit", "No"],
              ["SVM (RBF)", "Supervised", "High-dimensional, clear margins", "Slow on large n, no native probabilities", "Yes"],
              ["k-NN", "Supervised (lazy)", "Simple, no training", "Slow prediction, curse of dimensionality", "Yes"],
              ["Naive Bayes", "Supervised (generative)", "Very fast, text baseline, small data", "Independence assumption, poor calibration", "No"],
              ["k-means", "Unsupervised", "Fast, scalable", "Needs k, spherical clusters", "Yes"],
              ["DBSCAN", "Unsupervised", "Any shape, finds noise", "Varying density, eps tuning", "Yes"],
              ["PCA", "Unsupervised", "Compression, decorrelation, visualisation", "Linear, components hard to explain", "Yes"],
              ["Neural networks", "Supervised / self-supervised", "Unstructured data, huge data", "Data- and compute-hungry, opaque", "Yes"]
            ]
          },
          tips: [
            "The “no free lunch” theorem: no algorithm is best on every problem, so compare a few with the same CV and metric.",
            "Consider total cost: training time, inference latency, memory, maintenance and explainability, not only the validation score."
          ],
          qa: [
            ["You have a tabular dataset with 100k rows and mixed features. Which model would you try?", "I would start with a **baseline** (logistic or linear regression with proper encoding and scaling) to set the bar, then a **gradient-boosted tree** model (LightGBM, XGBoost or CatBoost if there are many categoricals) with early stopping and random or Bayesian search. Boosting usually wins on tabular data; I would only keep it if the gain over the baseline justifies the complexity."],
            ["When would you choose a random forest over gradient boosting?", "When I want a **robust model with little tuning**, parallel training, and low overfitting risk, or as a quick strong baseline. Gradient boosting usually reaches higher accuracy but needs careful tuning of learning rate, trees and depth plus early stopping, and is more sensitive to noisy labels."],
            ["How do you decide between a simple interpretable model and a complex accurate one?", "Quantify the **accuracy gap** on validation data and weigh it against the needs for **explainability, regulation, latency and maintenance**. If the gap is small, the simple model wins. If the complex one is clearly better, ship it with explanation tooling (SHAP), monitoring and, where needed, constraints like monotonicity."]
          ]
        }
      ]
    }
  ]
});
